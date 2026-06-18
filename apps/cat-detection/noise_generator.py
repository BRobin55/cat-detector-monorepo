import os
import subprocess
import numpy as np
import wave

_HERE = os.path.dirname(os.path.abspath(__file__))
_DEFAULT_OUTPUT = os.path.join(_HERE, "assets", "scare_sound.wav")


def _write_wav(data: np.ndarray, sample_rate: int, path: str) -> None:
    with wave.open(path, "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(data.tobytes())


def generate_noise(duration_ms=5000, frequency=18000, output=_DEFAULT_OUTPUT):
    sample_rate = 44100
    num_samples = int(sample_rate * (duration_ms / 1000.0))
    t = np.linspace(0, duration_ms / 1000.0, num_samples, False)
    wave_data = (np.sin(2 * np.pi * frequency * t) * 32767).astype(np.int16)
    _write_wav(wave_data, sample_rate, output)


def generate_sweep_noise(duration_ms=5000, start_freq=16000, end_freq=20000, sample_rate=44100, output=_DEFAULT_OUTPUT):
    num_samples = int(sample_rate * (duration_ms / 1000.0))
    t = np.linspace(0, duration_ms / 1000.0, num_samples, False)
    freqs = np.linspace(start_freq, end_freq, num_samples)
    wave_data = (np.sin(2 * np.pi * freqs * t) * 32767).astype(np.int16)
    _write_wav(wave_data, sample_rate, output)


def generate_pulsed_noise(duration_ms=5000, frequency=18000, pulse_ms=100, gap_ms=100, sample_rate=44100, output=_DEFAULT_OUTPUT):
    tone_samples = int(sample_rate * (pulse_ms / 1000.0))
    gap_samples = int(sample_rate * (gap_ms / 1000.0))
    total_samples = int(sample_rate * (duration_ms / 1000.0))

    tone = (np.sin(2 * np.pi * frequency * np.linspace(0, pulse_ms / 1000.0, tone_samples, False)) * 32767).astype(np.int16)
    gap = np.zeros(gap_samples, dtype=np.int16)

    chunks = []
    while sum(len(c) for c in chunks) < total_samples:
        chunks.extend([tone, gap])
    wave_data = np.concatenate(chunks)[:total_samples]
    _write_wav(wave_data, sample_rate, output)


if __name__ == "__main__":
    generate_noise()
    player = "afplay" if os.uname().sysname == "Darwin" else "aplay"
    subprocess.run([player, _DEFAULT_OUTPUT], check=False)
