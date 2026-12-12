# Strategic Roadmap & Evaluation Framework

> **Guiding Principle**: _Prioritize recognition accuracy and educator-verified content over adding more AI features._

This document details the evaluation protocol for recognition accuracy and 3D avatar fidelity, the database persistence boundaries, and the architectural roadmap for planned platform features.

---

## Part 1: Core Issues & Evaluation Protocols

### 1. Recognition Accuracy Evaluation Protocol

Software cannot claim recognition accuracy without a controlled, signer-independent evaluation benchmark. The current client-side MediaPipe sequence matcher must be rigorously evaluated across four critical dimensions:

| Dimension               | Evaluation Criteria & Variables                                                | Failure Modes / Mitigations                                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| **Signer Variation**    | Hand morphology, skin tone, finger flexibility, left/right dominance           | False rejection of non-dominant hands; normalize coordinates relative to wrist-to-middle-finger knuckle distance.                |
| **Camera Angles**       | $0^\circ$ direct front, $\pm 15^\circ$ elevation, $\pm 30^\circ$ yaw azimuth   | Spatial distortion in 2D projection; utilize MediaPipe 3D world landmarks ($x, y, z$) and invariant joint angle vectors.         |
| **Lighting Conditions** | Low illumination (<50 lux), backlighting, hard directional shadows             | Landmark jitter, hand dropouts; threshold confidence gates (`minHandDetectionConfidence: 0.7`) and warn user via UI light check. |
| **Signing Speed**       | Fast conversational signing ($>3$ gestures/sec) vs. deliberate learner signing | Temporal aliasing; Dynamic Time Warping (DTW) with relaxed boundary constraints and multi-resolution keyframe sampling.          |

#### Benchmark Methodology

1. **Signer-Split Datasets**: Evaluations must split by **signer ID** (never random frame splits) into Development (60%) and Held-Out (40%) sets to measure true generalizability.
2. **Standardized Metrics**:
   - **Top-1 / Top-3 Accuracy**: Percentage of correct signs identified within the top candidates.
   - **False Acceptance Rate (FAR)**: Rate at which incorrect or out-of-vocabulary gestures are accepted as valid.
   - **False Rejection Rate (FRR)**: Rate at which valid signs signed by new signers are rejected.
   - **Ambiguity Rate**: Rate where the runner-up score is within $\Delta < 0.08$ of the leading match.
3. **Reference Benchmarks**: Align evaluation with recognized academic corpora such as **CISLR** (_Corpus for Indian Sign Language Recognition_) and **iSign**.

---

### 2. Linguistic Verification of 3D Avatar (Avaturn GLB)

Visually plausible kinematic animation does not equal linguistic correctness in Indian Sign Language.

```
Kinematic Simulation (Avaturn GLB)   ≠   Linguistic Validity (ISL)
├─ 30 procedural finger joints             ├─ Phonological handshapes (e.g., flat 'B', curved 'C')
├─ Inverse kinematics (IK) on arms         ├─ Spatial signing envelope & contact points
└─ Interpolated trajectory timing          ├─ Non-manual grammatical markers (NMMs)
                                           └─ Prosodic holds, pauses, and repetition rate
```

- **The 5 Formational Parameters of ISL**: Every generated gesture must be verified across:
  1. **Handshape (_Kera_)**: Exact flexion/extension across all 15 finger joints per hand.
  2. **Location (_Sthana_)**: Anatomical relation to chest, temple, chin, mouth, or neutral space.
  3. **Movement (_Gati_)**: Arc, straight, oscillating, circular, or contacting trajectories.
  4. **Orientation (_Disha_)**: Palm facing inwards, outwards, upwards, downwards, or contralateral.
  5. **Non-Manual Markers (_NMM_)**: Eyebrow raises, head tilts, and mouth postures (compensated via real-time camera face mesh tracking since the current GLB lacks facial morph targets).
- **Fails-Closed Governance**: In accordance with `docs/CONTENT_REVIEW.md`, all avatar models remain with `educatorReviewStatus: 'pending'` until reviewed by certified Deaf/ISL educators.

---

### 3. Database Persistence & Production Reliability

The in-memory database store is intended exclusively for development and local offline evaluation. Production deployment strictly mandates persistent MongoDB storage:

- **Dual-Store Architecture (`DataStore`)**:
  - `memory`: In-memory volatile arrays for zero-configuration local runs.
  - `mongodb`: High-concurrency Mongoose collections (`users`, `progress`, `sessions`, `contributions`, `classrooms`, `auditlogs`).
- **Enforced Production Safeguards** in `server/index.js`:
  ```js
  if (production && !process.env.MONGODB_URI) {
    throw new Error('Production requires MONGODB_URI; the in-memory demo store is development-only.')
  }
  ```
- **Data Durability**:
  - User progress and attempt history persist across restarts.
  - Audit logs are written directly to MongoDB, providing an immutable audit trail.
  - Active refresh tokens expire according to server-side TTL indexes (`expires: 0`).

---

### 4. Community Contribution Governance & Educator Gates

Unvetted community contributions cannot be treated as authoritative curriculum or AI training data.

- **Two-Reviewer Independent Verification**:
  - Every community submission starts as `status: 'pending'`.
  - Requires **two distinct verified reviewers** (`role === 'verified_reviewer'`).
  - Contributor self-approval is blocked on both server and database layers.
  - Transitions to `status: 'approved'` only after 2 approvals with educator feedback.
- **Consent & Attribution Trail**:
  - Explicit informed consent record (`consentRecord.allowPublicTraining`) captured at recording time.
  - Authoritative lessons reference official [ISLRTC](https://islrtc.nic.in/) videos.

---

## Part 2: Feature Roadmap & Prioritization

In alignment with user guidance, **recognition accuracy and educator-verified content are prioritized over superficial AI features**.

```mermaid
flowchart TD
    subgraph P1["Priority 1: Core Reliability & Accuracy"]
        A1["Accuracy Evaluation Protocol<br/>(CISLR / Multi-condition)"] --> A2["Signer-Split Validation Suite"]
        A3["Deaf Educator Verification<br/>(5 ISL parameters review)"] --> A4["Persistent MongoDB Production Hardening"]
    end

    subgraph P2["Priority 2: Educator-Led Human Loop"]
        B1["Teacher-Student Live Practice Rooms<br/>(WebRTC / Canvas Sync)"]
        B2["Parent & Teacher Progress Reports<br/>(Weak sign analytics & PDF exports)"]
    end

    subgraph P3["Priority 3: Granular Feedback & Dialects"]
        C1["Personalized Parameter Feedback<br/>(Per-joint error breakdowns)"]
        C2["Regional ISL Dialect Variants<br/>(Northern, Southern, Western ISL)"]
        C3["Real-time Conversational Practice<br/>(Turn-taking sentence validation)"]
    end

    P1 --> P2
    P2 --> P3
```

### Horizon 1: Educator-Led Human-in-the-Loop Features

1. **Teacher-Student Live Practice Rooms**:
   - Real-time WebRTC camera sharing with peer landmark overlays.
   - Teachers can correct handshape, arm elevation, and wrist orientation live.
2. **Progress Reports for Teachers and Parents**:
   - Comprehensive reports detailing level completion, accuracy trends, and recurring weak signs.
   - Classroom analytics aggregating common errors across student cohorts.

### Horizon 2: Advanced Pedagogical Capabilities

1. **Personalized Gesture Feedback**:
   - Instead of binary match/fail, return structured parameter feedback: _"Wrist rotated too far inward"_ or _"Index finger should be fully extended"_.
2. **Regional ISL Dialect and Variation Support**:
   - Tag vocabulary with regional markers (e.g., Delhi, Mumbai, Chennai, Kolkata variations) as documented by ISLRTC regional research.
3. **Real-time Sign Language Conversation Practice**:
   - Multi-turn interactive conversational prompts evaluated with sentence-level sequence recognition and prompt-response validity.
