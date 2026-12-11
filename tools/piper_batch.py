#!/usr/bin/env python3
"""Speaks a batch of lines with a Piper neural voice. Called by tools/voice.js.
   usage: piper_batch.py model.onnx speaker_id length_scale jobs.json    (jobs.json: [[text, out.wav], ...])"""
import json, sys, wave, warnings
warnings.simplefilter('ignore')
from piper import PiperVoice, SynthesisConfig
model, speaker, length, jobs = sys.argv[1], int(sys.argv[2]), float(sys.argv[3]), json.load(open(sys.argv[4]))
voice = PiperVoice.load(model)
cfg = SynthesisConfig(speaker_id=speaker if speaker >= 0 else None, length_scale=length, noise_scale=0.5, noise_w_scale=0.6, sentence_silence=0.28)
for text, out in jobs:
    with wave.open(out, 'wb') as w:
        voice.synthesize_wav(text, w, syn_config=cfg)
