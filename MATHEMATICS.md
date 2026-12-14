# How the BB84 model works

## Encoding one photon

The two entries are real amplitudes along the horizontal and vertical axes. Linear polarization is periodic over 180°. Multiplying a state vector by −1 changes its global phase and leaves all measurement probabilities unchanged.

| Basis | Bit | Angle | State | Vector |
| --- | --- | --- | --- | --- |
| Z (+) | 0 | 0° | ∣0⟩ | (1, 0) |
| Z (+) | 1 | 90° | ∣1⟩ | (0, 1) |
| X (×) | 0 | 45° | ∣+⟩ | (1, 1)/√2 |
| X (×) | 1 | 135° | ∣−⟩ | (1, −1)/√2 |

Alice chooses her bit and basis independently. Bob chooses his basis independently of Alice and Eve. The complete history is sampled in one worker pass. Each UI stage reveals a different portion of that history. Bit generation, basis selection and preparation can be sampled per photon because all draws are independent.

For incoming state ψ and measurement eigenstate m, the Born rule gives

```text
P(m | ψ) = |⟨m | ψ⟩|² = (m₀ψ₀ + m₁ψ₁)²
```

The second equality uses the real amplitudes of these four states. The engine computes the probability of outcome zero and compares it to a uniform draw on [0, 1). Rounding at 14 decimal places suppresses floating-point roundoff in the exact probabilities 0, ½ and 1. The returned state is the measured eigenstate. A repeated measurement in that basis is deterministic.

## Why Eve causes errors

An intercepted photon is measured in Eve’s independently drawn basis. Eve sends a newly prepared photon in the collapsed state. The no-cloning theorem precludes a perfect universal copier for arbitrary unknown states.

For example, Alice sends horizontal ∣0⟩ and Eve measures X. Either diagonal is equally likely. If Bob measures Z, either diagonal gives him a 50% chance of reading 1. If Eve had measured Z she would have sent ∣0⟩ with certainty.

Condition on Alice and Bob choosing the same basis. Eve chooses the other basis half the time. On those events Bob is wrong half the time. At full interception this yields ½ × ½ = ¼. An interception probability p reduces the pre-noise error probability to e = p/4.

Independent readout noise flips Bob’s measured bit with probability n. A flip can undo an earlier error. Both p and n are fractions in the following calculation.

```text
P(error | sifted) = e(1 − n) + (1 − e)n
                   = n + p/4 − np/2
```

Thus with zero noise the predicted sifted error rates are 0%, 12.5% and 25% for interception fractions 0, ½ and 1. With full interception and 20% noise the prediction is 35%. Experimental counts are sampled independently of these predictions. Elevated QBER indicates disturbance and cannot identify the physical cause by itself.

## Sifting, disclosure and decisions

Alice and Bob publicly announce only their bases during sifting. For two independent uniform choices, P(match) = ¼ + ¼ = ½. A mismatch is discarded even when the observed bits coincidentally agree.

Let N be the transmitted count and M the number of matches. At sample fraction f the app chooses K = ceil(fM) distinct positions by partially shuffling the matching indices. Rounding up gives a nonempty comparison whenever M and f are positive. One sifted bit may therefore leave no candidate.

| Quantity | Calculation |
| --- | --- |
| Observer QBER | 100 × all sifted disagreements / M |
| Sample estimate | 100 × publicly compared disagreements / K |
| Bits left per party | M − K |
| Retention | 100 × (M − K) / N |

A zero denominator produces an unavailable value. If K is zero there is no decision. An estimate strictly greater than the threshold aborts the exchange. Otherwise at least one unexposed bit is required to display a candidate. Revealed bits are always removed in original transmission order. An abort can still show rejected strings for inspection. Sample agreement does not imply that the remaining strings agree.

The 11% default illustrates a decision rule. Real BB84 requires authenticated classical communication, reconciliation of residual bit errors, accounting for disclosed information and privacy amplification. A security proof depends on the device and attack model, post-processing and finite-key bounds. See [Shor and Preskill’s BB84 security proof](https://arxiv.org/abs/quant-ph/0003004) and [Tomamichel and coauthors on finite keys](https://arxiv.org/abs/1103.4130).

## Statistics and reproducibility

The lab reports a two-sided 95% Wilson score interval for the underlying sifted error probability under independent trials. For observed fraction q and z ≈ 1.96, compute both endpoints with

```text
(q + z²/(2M) ± z √(q(1 − q)/M + z²/(4M²))) / (1 + z²/M)
```

The app converts endpoints to percentages. This interval uses all sifted observations and is unavailable when M = 0. It is descriptive and does not certify a key. The live chart plots cumulative ratios at matching photon indices. Large traces use a stride to limit plotted points while preserving the first and last observations.

By default the engine draws unsigned 32-bit integers with Web Crypto and divides by 2³². The optional educational Mulberry32 stream uses an unsigned 32-bit seed and is predictable. Replay reuses stored outcomes. Neither source turns this model into physical quantum communication. The model assumes one ideal photon per transmission, no losses, perfect basis alignment, independent readout flips and only an intercept-and-resend attack.
