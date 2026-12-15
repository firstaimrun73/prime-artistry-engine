#!/usr/bin/env python3
from pathlib import Path

p = Path("src/lib/payments.handlers.ts")
t = p.read_text()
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
elif '"premium_studio"' in t[t.find("planSchema"): t.find("planSchema")+280]:
    print("already ok")
else:
    raise SystemExit("fail")
t = t.replace(
    "Annual billing is only available for Starter, Pro, and Ultra.",
    "Annual billing is only available for public plans (Starter, Plus, Pro, Master Studio).",
)
t = t.replace(
    "Motio2edit uses one-time payments for Starter, Pro, and Ultra. ",
    "Motio2edit uses one-time payments for Starter, Plus, Pro, and Master Studio. ",
)
p.write_text(t)

plans = Path("src/lib/plans.ts")
if plans.exists():
    pt = plans.read_text()
    pt = pt.replace(
        'id: "premium_studio",\n    name: "Premium Studio",',
        'id: "premium_studio",\n    name: "Master Studio",',
    )
    plans.write_text(pt)
print("done")
