"""Optional 45.8 cm spectral cross-check. Python 3.10+ and NumPy.

python spectrum.py
python spectrum.py --origin PATH_TO_fig3.opju   # Also verify public workspace markers.
"""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np

from check import ANCHOR, HERE, SCALE, events, period, prefix60, read_exports, require

# These values can be checked from the Zenodo file without running Origin software.
OPJU_SHA256 = "5efc59fdb5612fd6ddc7e4dc6358a798307615f374db0b4c492e0893b41c1ab4"
OPJU_HZ = 0.73370742722790505
OPJU_STEP = 3.3819021237303785e-002


def check_markers(path):
    data = path.read_bytes()
    require(hashlib.sha256(data).hexdigest() == OPJU_SHA256, "Expected Zenodo fig3.opju")
    # Locate public tags in the stored bytes. We never launch the project or its scripts.
    peak = data.index(b"<xc>0.73370742722790505</xc>")
    fft = data.index(b"<FFT1>")
    require(peak < fft, "Missing nearby peak parameters")
    section = data[fft:fft+2600].replace(b"\x7f", b"")
    for value in (b"[L458cm]&quot;L=45.8cm&quot;!B&quot;Angle&quot;",
                  b'Label="Sampling Interval">3.3819021237303785e-002</interval>',
                  b"[L458cm]FFTResultData1!A&quot;Frequency&quot;[1]:I&quot;dB&quot;[1084]"):
        require(value in section, "Expected FFT tag not found")
    print("PASS: fig3.opju file, peak parameter, input, FFT interval and 1084-bin output")


def gaussian_peak(f, amplitude):
    # Fit offset + height exp(-0.5 ((f - center)/sigma)^2).
    # Start at the discrete maximum, with sigma = one frequency bin.
    # Fit all bins, including the background. No published fit values enter the solver.
    p = np.array([amplitude.mean(), amplitude.max(), f[np.argmax(amplitude)], f[1]])
    for _ in range(100):
        b, h, center, sigma = p
        require(sigma > 0, "Invalid peak width")
        u = (f-center) / sigma
        e = np.exp(-0.5 * u**2)
        J = np.column_stack((np.ones_like(f), e, h*e*u/sigma, h*e*u**2/sigma))
        step, _, rank, _ = np.linalg.lstsq(J, amplitude - (b + h*e), rcond=None)
        require(rank == 4, "Singular peak fit")
        p += step
        if np.max(np.abs(step)) < 1e-11:
            return float(p[2])
    raise ValueError("Gaussian peak fit did not converge")


def compare(rows):
    time, angle, _ = np.asarray(rows, dtype=float).T / SCALE
    n = len(time)
    # A single mean step replaces all the irregular observed gaps for this FFT.
    dt = (time[-1] - time[0]) / (n-1)
    freq = np.fft.rfftfreq(n, dt)
    mag = np.abs(np.fft.rfft(angle)) / n
    mag[1:] *= 2
    if n % 2 == 0:
        mag[-1] /= 2  # even N has a unique Nyquist bin
    peak = gaussian_peak(freq, mag)
    return {
        "samples": n,
        "observed_bounds_s": [float(time[0]), float(time[-1])],
        "mean_step_s": round(float(dt), 12),
        "frequency_bins": len(freq),
        "gaussian_center_hz": round(peak, 9),
        "inverse_center_s": round(1 / peak, 9),
        "observed_rising_period_s": round(period(events(rows)), 9)
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origin", type=Path, help="Optional local copy of fig3.opju from Zenodo")
    parser.add_argument("--raw", type=Path, default=HERE / "raw")
    args = parser.parse_args()
    if args.origin:
        check_markers(args.origin)
    rows = read_exports(args.raw)[ANCHOR]
    results = {"first_60_s": compare(prefix60(rows)), "whole_file": compare(rows)}
    whole = results["whole_file"]
    require(whole["samples"] == 2167 and whole["frequency_bins"] == 1084, "Full-file FFT")
    require(abs(whole["mean_step_s"] - OPJU_STEP) < 1e-12, "Mean step")
    require(abs(whole["gaussian_center_hz"] - OPJU_HZ) < 1e-6, "Archived peak")
    require(abs(results["first_60_s"]["gaussian_center_hz"] - 0.733825) < 1e-5, "60 s peak")
    print(json.dumps(results, indent=2))
    print("PASS: full-file estimate agrees with the archived peak to within 0.000001 Hz")


if __name__ == "__main__":
    main()
