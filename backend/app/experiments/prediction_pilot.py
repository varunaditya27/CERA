"""Run an exploratory representation-based prediction-range pilot."""
import importlib.metadata
import math
import copy
import random
import time
from pathlib import Path

from app.features.amylase_representations import CACHE, CACHE_SHA256, load_verified_representations
from app.datasets import hydro
from app.datasets.registry import dataset_source
from app.features import hydro_representations, ired_representations
from app.experiments.experiment import Experiment
from app.experiments.acquisition import acquisition_scores, choose_acquisition
from app.predictors.calibration_policy import recent_calibration
from app.experiments.local_search import propose_local
from app.predictors.prediction_intervals import interval_radius
from app.features.gp_vectors import load_gp_vectors
from app.features.variant_vectors import cache_path, load_variant_vectors
from app.predictors.augmented_group import fit_augmented_group
from app.predictors.gp_group import fit_gp_group
from app.predictors.hybrid_predictor import fit_hybrid_group, hybrid_configuration
from app.predictors.predictor_group import fit_group, predict_group, predict_members
from app.predictors.range_report import summarize_ranges
from app.provenance.sources import PILOT_SOURCE_NAMES, source_hashes
from app.rewards.repair_coordinator import handle_warnings
from app.rewards.rollback_monitor import RollbackMonitor
from app.rewards.repair_menu import TERMS
from app.rewards.disagreement_targets import disagreement_targets
from app.rewards.reward_distance import known_distances, normalized_distances
from app.rewards.reward_selection import select_batch
from app.rewards.reward_spec import validate_spec
from app.rewards.weight_arms import WeightArms
from app.experiments.selection import PENALTIES
from app.rewards.warning_checks import (constraint_warning, coverage_warning, disagreement_warning,
                                distance_snapshot, diversity_warning, support_warning)

ADAPT_RATE = 1.0


def run_pilot(output_dir, seed=1, role_seed=3, member_seed=4, reward_spec=None, reward_origin=None,
              repair=False, repair_advisor=None, repair_model=None, dataset='amylase', acquisition=None,
              local_search=None, targeted_disagreement=False, direct_diversity=False, initial_pool='train',
              stop_on_failed_repairs=True, bypass_evidence_gate=False, disabled_repair_terms=(),
              universal_penalty=False, apply_last_rejected=False, rollback_monitor=False, reactive_calibration=False, hybrid_device=None,
              augmented=False, adaptive_weights=False, gp=False):
    if acquisition not in (None, 'ucb', 'ei') or (acquisition is not None and (reward_spec is not None or repair)):
        raise ValueError('Invalid acquisition configuration')
    if (local_search not in (None, 'genetic', 'adalead') or
            (local_search is not None and (acquisition is not None or reward_spec is not None or repair))):
        raise ValueError('Invalid local search configuration')
    if repair and reward_spec is None:
        raise ValueError('Repair requires a reward specification')
    if (targeted_disagreement or direct_diversity) and not repair:
        raise ValueError('Experimental repair checks require repair mode')
    if repair_advisor is not None and not repair:
        raise ValueError('A repair advisor requires repair mode')
    if not isinstance(stop_on_failed_repairs, bool) or (not stop_on_failed_repairs and not repair):
        raise ValueError('Disabling repair abstention requires a repair run')
    if not isinstance(bypass_evidence_gate, bool) or (bypass_evidence_gate and (not repair or dataset != 'amylase')):
        raise ValueError('Bypassing repair evidence is restricted to Amylase development repair runs')
    if (not isinstance(disabled_repair_terms, (tuple, list)) or len(disabled_repair_terms) > 1
            or any(term not in TERMS.values() for term in disabled_repair_terms)
            or (disabled_repair_terms and (not repair or dataset != 'amylase'))):
        raise ValueError('Removing a repair term is restricted to Amylase development repair runs')
    if (not isinstance(universal_penalty, bool) or
            (universal_penalty and (not repair or dataset != 'amylase' or not stop_on_failed_repairs
                                    or bypass_evidence_gate or disabled_repair_terms))):
        raise ValueError('Universal penalty is restricted to isolated Amylase development repair runs')
    if (not isinstance(apply_last_rejected, bool) or
            (apply_last_rejected and (not repair or dataset != 'amylase' or not stop_on_failed_repairs
                                      or bypass_evidence_gate or disabled_repair_terms or universal_penalty))):
        raise ValueError('Applying rejected repairs is restricted to isolated Amylase development repair runs')
    if (not isinstance(rollback_monitor, bool) or (rollback_monitor and
            (not repair or dataset != 'amylase' or not stop_on_failed_repairs or bypass_evidence_gate
             or disabled_repair_terms or universal_penalty or apply_last_rejected))):
        raise ValueError('Rollback monitoring is restricted to isolated Amylase repair runs')
    if (not isinstance(reactive_calibration, bool) or (reactive_calibration and
            (dataset != 'amylase' or reward_spec is None or rollback_monitor or not stop_on_failed_repairs
             or bypass_evidence_gate or disabled_repair_terms or universal_penalty or apply_last_rejected))):
        raise ValueError('Reactive calibration is restricted to isolated Amylase reward runs')
    if (hybrid_device not in (None, 'cpu', 'cuda') or (hybrid_device is not None and
            (dataset != 'amylase' or reward_spec is None or rollback_monitor or reactive_calibration
             or not stop_on_failed_repairs or bypass_evidence_gate or disabled_repair_terms
             or universal_penalty or apply_last_rejected))):
        raise ValueError('Hybrid prediction is restricted to isolated Amylase reward runs')
    if not isinstance(adaptive_weights, bool) or (adaptive_weights and not (
            augmented and repair and reward_spec is not None and repair_advisor is None)):
        raise ValueError('Adaptive weights need the augmented predictor, repair mode and no advisor')
    if not isinstance(gp, bool) or (gp and not augmented):
        raise ValueError('The Gaussian process predictor is a variant of the augmented predictor')
    if not isinstance(augmented, bool) or (augmented and (hybrid_device or local_search is not None)):
        raise ValueError('Augmented prediction cannot combine with the mixed predictor or local search')
    hybrid_config = hybrid_configuration(hybrid_device) if hybrid_device else None
    if reward_spec is not None:
        reward_spec = copy.deepcopy(reward_spec)
        validate_spec(reward_spec)
    data_path, reference_path, loader = dataset_source(dataset)
    if augmented:
        cache = cache_path(dataset)
        vectors, cache_hash = load_gp_vectors(dataset) if gp else load_variant_vectors(dataset)
    elif dataset == 'amylase':
        cache, cache_hash = CACHE, CACHE_SHA256
        vectors = load_verified_representations()
    elif dataset == 'ired':
        cache, cache_hash = ired_representations.CACHE, ired_representations.CACHE_SHA256
        vectors = ired_representations.load_verified_representations()
    elif isinstance(dataset, str) and dataset.startswith('hydro-') and dataset.removeprefix('hydro-') in hydro.PROTEINS:
        protein = dataset.removeprefix('hydro-')
        cache = hydro.ROOT / 'output/representations' / f'hydro_{protein}_esm2_c731040.npz'
        cache_hash = hydro_representations.CACHE_HASHES[protein]
        vectors = hydro_representations.load_verified_representations(protein)
    else:
        raise ValueError('Unknown dataset')
    output = Path(output_dir)
    output.mkdir(parents=True, exist_ok=False)
    start = time.perf_counter()
    budget = reward_spec['budget'] if reward_spec else {'rounds': 10, 'batch_size': 10}
    mutation_limit = reward_spec['hard_constraints']['max_mutations'] if reward_spec else 4
    run = Experiment(data_path, reference_path, output / 'run.jsonl', seed=seed,
                     budget=budget['rounds'] * budget['batch_size'], batch_size=budget['batch_size'],
                     max_mutations=mutation_limit, loader=loader, initial_pool=initial_pool)
    try:
        initial = sorted(run.revealed)
        reserved = sorted(random.Random(role_seed).sample(initial, 20))
        generator = random.Random(member_seed)
        reference = ''.join(reference_path.read_text(encoding='utf-8').splitlines()[1:])
        history = []
        round_number = 0
        failures = 0
        range_scale = 1.0
        arms = WeightArms(reward_spec) if adaptive_weights else None
        monitor = RollbackMonitor() if rollback_monitor else None
        run.record_settings({'method': ('esm_bootstrap_ridge_' + local_search if local_search else
                                       'esm_bootstrap_ridge_' + acquisition if acquisition else
                                       'esm_hybrid_reward' if hybrid_device else
                                       'esm_augmented_reward' if augmented and reward_spec else
                                       'esm_augmented_greedy' if augmented and acquisition is None else
                                       'esm_bootstrap_ridge_reward' if reward_spec else 'esm_bootstrap_ridge_greedy'),
                             'acquisition': acquisition, 'local_search': local_search,
                             'dataset': dataset,
                             'reward_spec': reward_spec, 'reward_origin': reward_origin, 'repair': repair,
                             'targeted_disagreement': targeted_disagreement,
                             'direct_diversity': direct_diversity,
                             'stop_on_failed_repairs': stop_on_failed_repairs,
                             'bypass_evidence_gate': bypass_evidence_gate,
                             'disabled_repair_terms': list(disabled_repair_terms),
                             'universal_penalty': universal_penalty,
                             'apply_last_rejected': apply_last_rejected,
                             'rollback_monitor': rollback_monitor,
                             'reactive_calibration': reactive_calibration,
                             'hybrid_device': hybrid_device, 'augmented': augmented, 'gp': gp, 'adaptive_weights': adaptive_weights,
                             'hybrid_source_sha256': source_hashes(('hybrid_predictor.py',)) if hybrid_device else None,
                             'hybrid_configuration': hybrid_config,
                             'calibration_source_sha256': source_hashes(('calibration_policy.py',)) if reactive_calibration else None,
                             'rollback_source_sha256': source_hashes(('rollback_monitor.py',)) if monitor else None,
                             'repair_advisor': 'gemini' if repair_advisor else 'rule_based',
                             'repair_model': repair_model,
                             'role_seed': role_seed,
                             'member_seed': member_seed, 'reserved_ids': reserved,
                             'penalties': PENALTIES, 'folds': 5, 'cv_seed': seed,
                             'cv_scoring': 'neg_mean_squared_error', 'member_count': 5,
                             'spread_ddof': 0, 'nominal_coverage': 0.9,
                             'interval': 'absolute_residual_order_statistic',
                             'cache_sha256': cache_hash,
                             'source_sha256': source_hashes(PILOT_SOURCE_NAMES),
                             'scikit_learn': importlib.metadata.version('scikit-learn'),
                             'numpy': importlib.metadata.version('numpy'),
                             'scipy': importlib.metadata.version('scipy')})
        while run.stop_reason is None:
            round_number += 1
            known = run.revealed
            fitting = sorted(set(known) - set(reserved))
            member_seeds = generator.sample(range(2**32), 5)
            if hybrid_device:
                hybrid_start = time.perf_counter()
                models, penalty, hybrid_fit = fit_hybrid_group(vectors, known, fitting, reserved, seed,
                                                                member_seeds, hybrid_device)
                hybrid_fit_seconds = time.perf_counter() - hybrid_start
            elif augmented:
                fit = fit_gp_group if gp else fit_augmented_group
                models, penalty, augmented_fit = fit(vectors, known, fitting, reserved, seed, member_seeds)
            else:
                models, penalty = fit_group(vectors, known, fitting, reserved, seed, member_seeds)
            calibration_predictions, _ = predict_group(models, vectors, reserved)
            radius = interval_radius(calibration_predictions, [known[identifier] for identifier in reserved])
            if augmented:
                radius *= range_scale
            candidate_sequences = run.candidates
            candidates = sorted(candidate_sequences)
            means, spreads = predict_group(models, vectors, candidates)
            ranges = {identifier: {'mean': float(mean), 'spread': float(spread),
                                   'lower': float(mean - radius), 'upper': float(mean + radius)}
                      for identifier, mean, spread in zip(candidates, means, spreads)}
            round_settings = {'penalty': penalty, 'member_seeds': member_seeds,
                              'fitting_ids': fitting, 'interval_radius': radius}
            if reactive_calibration:
                round_settings['calibration_ids'] = reserved
            if augmented:
                round_settings['augmented_fit'] = augmented_fit
                round_settings['range_scale'] = range_scale
            if hybrid_device:
                round_settings['hybrid_fit'] = hybrid_fit
                round_settings['hybrid_fit_seconds'] = hybrid_fit_seconds
            run.record_settings(round_settings)
            count = min(budget['batch_size'], run.remaining, len(candidates))
            batch_budget = run.remaining
            if local_search is not None:
                known_ids = sorted(known)
                known_means, _ = predict_group(models, vectors, known_ids)
                known_predictions = {i: float(value) for i, value in zip(known_ids, known_means)}
                proposal = propose_local(local_search, run.revealed_sequences, known, known_predictions,
                                         candidate_sequences, {i: ranges[i]['mean'] for i in candidates}, count)
                run.record_settings({'round': round_number, 'local_search_proposal': proposal,
                                     'local_search_known_predictions': known_predictions,
                                     'local_search_candidate_predictions': {i: ranges[i]['mean'] for i in candidates}})
                chosen = proposal['selected']
                if not chosen:
                    run.stop_early('no_neighbors')
                    break
            elif acquisition is not None:
                scores = acquisition_scores(ranges, max(known.values()), acquisition)
                chosen = choose_acquisition(scores, count)
                run.record_settings({'round': round_number, 'acquisition_best': max(known.values()),
                                     'acquisition_scores': scores})
            elif reward_spec is None:
                chosen = sorted(candidates, key=lambda identifier: (-ranges[identifier]['mean'], identifier))[:count]
            else:
                distance = normalized_distances(sorted(known), candidates, vectors)
                features = {i: {'sequence': candidate_sequences[i], 'mean': ranges[i]['mean'],
                                'spread': ranges[i]['spread'], 'distance': distance['distances'][i]}
                            for i in candidates}
                arm = arms.choose() if arms else None
                round_spec = arms.specs[arm] if arms else reward_spec
                selected = select_batch(round_spec, features, reference, run.remaining)
                chosen = [entry['id'] for entry in selected]
                run.record_settings({'round': round_number, 'reward_distance': distance,
                                     'reward_selection': selected, 'weight_arm': arm,
                                     'round_spec': round_spec if arms else None})
            if repair:
                known_ids = sorted(known)
                known_means, known_spreads = predict_group(models, vectors, known_ids)
                known_distance = known_distances(known_ids, vectors)
                calibration = [{'lower': float(prediction - radius), 'upper': float(prediction + radius),
                                'score': known[identifier]}
                               for identifier, prediction in zip(reserved, calibration_predictions)]
                earlier = [{'mean': float(mean), 'spread': float(spread), 'distance': known_distance[identifier],
                            'score': known[identifier]}
                           for identifier, mean, spread in zip(known_ids, known_means, known_spreads)
                           if identifier not in reserved]
                run.record_settings({'round': round_number, 'repair_calibration': calibration,
                                     'repair_earlier_ids': fitting, 'repair_earlier': earlier})
            constraint = constraint_warning(chosen, candidate_sequences, reference, run.remaining,
                                            batch_size=budget['batch_size'], max_mutations=mutation_limit)
            run.record_warning(round_number, constraint)
            if constraint['status'] == 'triggered':
                raise ValueError('Selected batch violates constraints')
            diversity = diversity_warning({i: candidate_sequences[i] for i in chosen})
            run.record_warning(round_number, diversity)
            mean_map = {identifier: ranges[identifier]['mean'] for identifier in candidates}
            if targeted_disagreement:
                terms = reward_spec['terms']
                group_scores = {i: (ranges[i]['mean'] - terms['uncertainty_penalty']['weight'] * ranges[i]['spread']
                                    - terms['distance_penalty']['weight'] * distance['distances'][i])
                                for i in candidates}
            else:
                group_scores = mean_map
            top = sorted(candidates, key=lambda identifier: (-group_scores[identifier], identifier))[:100]
            member_values = predict_members(models, vectors, top)
            members = {identifier: [float(value) for value in member_values[:, index]]
                       for index, identifier in enumerate(top)}
            disagreement = disagreement_warning(group_scores, members)
            run.record_warning(round_number, disagreement)
            if targeted_disagreement:
                target_evidence = disagreement_targets(disagreement, chosen)
                run.record_settings({'round': round_number, 'disagreement_target_evidence': target_evidence})
            snapshot = distance_snapshot(sorted(known), chosen, vectors)
            run.record_settings({'round': round_number, 'distance_snapshot': snapshot})
            measurements = run.reveal(chosen, prediction_ranges=ranges)
            if arms:
                arms.observe(arm, list(measurements.values()), list(known.values()))
            if augmented:
                missed = sum(not ranges[i]['lower'] <= v <= ranges[i]['upper'] for i, v in measurements.items())
                range_scale = min(20.0, max(0.5, range_scale * math.exp(ADAPT_RATE * (missed / len(measurements) - 0.1))))
            support = support_warning(snapshot, ranges, measurements)
            run.record_warning(round_number, support)
            history.extend((identifier, ranges[identifier]['lower'] <= score <= ranges[identifier]['upper'])
                           for identifier, score in measurements.items())
            coverage = coverage_warning(history)
            run.record_warning(round_number, coverage)
            rolled_back = False
            if monitor is not None:
                reward_spec, monitoring_events = monitor.observe(
                    reward_spec, round_number, [(i, ranges[i]['lower'] <= value <= ranges[i]['upper'])
                                                for i, value in measurements.items()])
                if monitoring_events:
                    run.record_settings({'round': round_number, 'rollback_events': monitoring_events})
                    rolled_back = any(event['status'] == 'rolled_back' for event in monitoring_events)
            if repair and not adaptive_weights and run.stop_reason is None and not rolled_back:
                previous_spec = copy.deepcopy(reward_spec) if monitor is not None else None
                warnings = {'support_shift': support, 'coverage': coverage,
                            'disagreement': disagreement, 'diversity': diversity}
                targets = {'support_shift': (support['evidence'] or {}).get('qualifying_ids', []),
                           'coverage': [i for i, value in measurements.items()
                                        if not ranges[i]['lower'] <= value <= ranges[i]['upper']],
                           'disagreement': target_evidence['targets'] if targeted_disagreement else chosen,
                           'diversity': chosen}
                reward_spec, failures, actions, abstain = handle_warnings(
                    reward_spec, warnings, targets, features, reference, batch_budget, calibration, earlier, failures,
                    advisor=repair_advisor, direct_diversity=direct_diversity,
                    stop_on_failed_repairs=stop_on_failed_repairs, bypass_evidence_gate=bypass_evidence_gate,
                    disabled_repair_terms=disabled_repair_terms, universal_penalty=universal_penalty,
                    apply_last_rejected=apply_last_rejected)
                run.record_settings({'round': round_number, 'repair_actions': actions,
                                     'consecutive_failures': failures})
                if monitor is not None:
                    for action in actions:
                        if action['status'] == 'accepted':
                            events = monitor.register(previous_spec, action['specification'], round_number)
                            run.record_settings({'round': round_number, 'rollback_events': events})
                            previous_spec = action['specification']
                if abstain:
                    run.stop_early('failed_repairs')
            if reactive_calibration and coverage['status'] == 'triggered' and run.stop_reason is None:
                updated = recent_calibration(history, run.revealed)
                run.record_settings({'round': round_number, 'calibration_update': {
                    'previous_ids': reserved, 'new_ids': updated, 'active_from_round': round_number + 1}})
                reserved = updated
        if monitor is not None:
            events = monitor.finish()
            if events:
                run.record_settings({'round': round_number, 'rollback_events': events})
    finally:
        run.close()
    rows = summarize_ranges(output / 'run.jsonl', output / 'coverage.csv')
    return {'batches': len(rows), 'seconds': time.perf_counter() - start, 'cache': str(cache)}
