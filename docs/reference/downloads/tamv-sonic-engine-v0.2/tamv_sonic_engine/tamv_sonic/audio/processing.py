"""Dependency-light audio utilities; arrays use [frames, channels]."""
import numpy as np

def as_frames_channels(audio):
    a = np.asarray(audio, dtype=np.float32)
    if a.ndim == 1:
        a = a[:, None]
    elif a.ndim == 2 and a.shape[0] <= 8 and a.shape[1] > a.shape[0]:
        a = a.T
    if a.ndim != 2 or not a.size:
        raise ValueError("Audio must be a non-empty 1D or 2D array")
    if not np.isfinite(a).all():
        raise ValueError("Audio contains NaN or infinite values")
    return np.ascontiguousarray(a)

def normalize_peak(audio, peak=0.98):
    if not 0 < peak <= 1:
        raise ValueError("peak must be in (0, 1]")
    a = as_frames_channels(audio).copy()
    current = float(np.max(np.abs(a)))
    if current > 0:
        a *= min(1.0, peak / current)
    return a

def apply_fades(audio, sample_rate, fade_in=0.0, fade_out=0.0):
    if sample_rate <= 0 or fade_in < 0 or fade_out < 0:
        raise ValueError("Invalid sample rate or fade duration")
    a = as_frames_channels(audio).copy()
    n = len(a)
    fi = min(n, round(fade_in * sample_rate))
    fo = min(n, round(fade_out * sample_rate))
    if fi:
        a[:fi] *= np.linspace(0.0, 1.0, fi, endpoint=True, dtype=np.float32)[:, None]
    if fo:
        a[n-fo:] *= np.linspace(1.0, 0.0, fo, endpoint=True, dtype=np.float32)[:, None]
    return a

def compose_segments(segments, sample_rate=None, crossfade=0.0):
    """Join (audio, sample_rate) segments. Resampling is deliberately not implicit."""
    segments = list(segments)
    if not segments:
        raise ValueError("At least one segment is required")
    prepared = []
    target_sr = sample_rate or int(segments[0][1])
    channels = None
    for audio, sr in segments:
        if int(sr) != target_sr:
            raise ValueError("All segments must use the target sample rate; resample explicitly first")
        a = as_frames_channels(audio)
        if channels is None:
            channels = a.shape[1]
        if a.shape[1] != channels:
            raise ValueError("All segments must have the same channel count")
        prepared.append(a)
    overlap = round(crossfade * target_sr)
    if crossfade < 0 or (overlap and any(len(a) <= overlap for a in prepared)):
        raise ValueError("Crossfade must be nonnegative and shorter than every segment")
    result = prepared[0]
    for nxt in prepared[1:]:
        if overlap:
            fade_out = np.linspace(1, 0, overlap, endpoint=True, dtype=np.float32)[:, None]
            fade_in = np.linspace(0, 1, overlap, endpoint=True, dtype=np.float32)[:, None]
            mixed = result[-overlap:] * fade_out + nxt[:overlap] * fade_in
            result = np.concatenate([result[:-overlap], mixed, nxt[overlap:]], axis=0)
        else:
            result = np.concatenate([result, nxt], axis=0)
    return result
