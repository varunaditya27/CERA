'use client';

import { useEffect } from 'react';
import { presets, setScene } from '@/lib/scene';

export default function ScenePreset({ name }: { name: keyof typeof presets }) {
  useEffect(() => { setScene(presets[name]); }, [name]);
  return null;
}
