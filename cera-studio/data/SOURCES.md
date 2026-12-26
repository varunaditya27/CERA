# Dataset sources and attribution

These are the unmodified DeepChem MoleculeNet CSV snapshots. Cite [Wu et al., MoleculeNet](https://doi.org/10.1039/C7SC02664A) and the original sources below. Studio retains the first occurrence of each canonical isomeric SMILES in CSV order. Row numbers in downloader diagnostics start at one after the header.

## ESOL

- Local split: `raw/molecules/delaney-processed.csv`
- [MoleculeNet split download](https://deepchemdata.s3-us-west-1.amazonaws.com/datasets/delaney-processed.csv)
- Original publication: Delaney, [Estimating Aqueous Solubility Directly from Molecular Structure](https://doi.org/10.1021/ci034243x).
- Licence for the [original supporting information](https://doi.org/10.1021/ci034243x.s001): CC BY-NC 4.0.
- Measured logS (mol/L): 1,128 raw rows, 1,117 retained, 0 invalid and 11 duplicate canonical SMILES.
- Raw SHA-256: `8c06a76f0c6487d29ab0f903e6a7a7139f189ab3c1178f159c8be8964602f189`.

## FreeSolv

- Local split: `raw/molecules/SAMPL.csv`
- [MoleculeNet split download](https://deepchemdata.s3-us-west-1.amazonaws.com/datasets/SAMPL.csv)
- Original data: Mobley and Guthrie, [FreeSolv](https://github.com/MobleyLab/FreeSolv).
- Licence identified by the [original repository](https://api.github.com/repos/MobleyLab/FreeSolv/license): CC BY 4.0.
- Experimental hydration free energy (kcal/mol): 642 raw rows, 642 retained, 0 invalid and 0 duplicates.
- Raw SHA-256: `ab5895d914ee87cb563bd7b9611e869527bba45bec6b014d34dc495a0f9dcb72`.

## Lipophilicity

- Local split: `raw/molecules/Lipophilicity.csv`
- [MoleculeNet split download](https://deepchemdata.s3-us-west-1.amazonaws.com/datasets/Lipophilicity.csv)
- Original data: AstraZeneca, [ChEMBL document CHEMBL3301361](https://doi.org/10.6019/CHEMBL3301361).
- [ChEMBL data licence](https://www.ebi.ac.uk/chembl/): CC BY-SA 3.0.
- Experimental logD: 4,200 raw rows, 4,200 retained, 0 invalid and 0 duplicates.
- Raw SHA-256: `aed41590cb30609d51d8e08ad3ff06495a76e80e211358801f596b10da69bacd`.
