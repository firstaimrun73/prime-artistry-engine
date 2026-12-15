#!/usr/bin/env python3
from pathlib import Path

# plans.ts display name
p = Path("src/lib/plans.ts")
t = p.read_text()
t = t.replace(
    'id: "premium_studio",\n    name: "Premium Studio",',
    'id: "premium_studio",\n    name: "Master Studio",',
)
t = t.replace(
    'positioning: "Unlocks Premium generation modes and higher-quality models.",',
    'positioning: "Master Studio — Premium generation unlocked for the highest quality.",',
)
p.write_text(t)
print("plans ok")

# payments schema
h = Path("src/lib/payments.handlers.ts")
t = h.read_text()
old = '''const planSchema = z.enum([
  "starter",
  "pro",
  "ultra",
  "lite",
  "plus",
  "studio",
  "business",
]);'''
new = '''const planSchema = z.enum([
  "starter",
  "plus",
  "pro",
  "premium_studio",
  "ultra",
  "lite",
  "studio",
  "business",
]);'''
if old in t:
    t = t.replace(old, new)
    print("handlers schema ok")
elif '"premium_studio"' in t[t.find("planSchema"):t.find("planSchema")+280]:
    print("handlers already has premium_studio")
else:
    raise SystemExit("handlers patch failed")
t = t.replace(
    "Annual billing is only available for Starter, Pro, and Ultra.",
    "Annual billing is only available for public plans (Starter, Plus, Pro, Master Studio).",
)
t = t.replace(
    "Motio2edit uses one-time payments for Starter, Pro, and Ultra. ",
    "Motio2edit uses one-time payments for Starter, Plus, Pro, and Master Studio. ",
)
h.write_text(t)

# pricing copy
pr = Path("src/routes/pricing.tsx")
if pr.exists():
    t = pr.read_text()
    t = t.replace(
        '''  premium_studio: [
    "Premium generation mode unlocked",
    "Premium image & video models where supported",
    "Advanced reference editing",
    "Priority processing · all Standard benefits",
  ],''',
        '''  premium_studio: [
    "10,000 monthly credits",
    "Premium generation mode unlocked",
    "Better prompt adherence & advanced AI intelligence",
    "Stronger reference-image understanding",
    "Premium models & higher-quality generation",
  ],''',
    )
    # newer credits copy
    t = t.replace(
        '''  premium_studio: [
    "10,000 monthly credits",
    "Premium generation mode unlocked",
    "Premium image & video models where supported",
    "Advanced reference editing · priority processing",
  ],''',
        '''  premium_studio: [
    "10,000 monthly credits",
    "Premium generation mode unlocked",
    "Better prompt adherence & advanced AI intelligence",
    "Stronger reference-image understanding",
    "Premium models & higher-quality generation",
  ],''',
    )
    pr.write_text(t)
    print("pricing ok")
print("done")
