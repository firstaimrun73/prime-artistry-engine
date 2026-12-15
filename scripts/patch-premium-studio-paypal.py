#!/usr/bin/env python3
from pathlib import Path

p = Path("src/lib/payments.handlers.ts")
t = p.read_text()
if '"premium_studio"' in t and "planSchema" in t:
    # still ensure it's inside the enum
    pass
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
    print("replaced enum")
elif '"premium_studio"' in t[t.find("planSchema"): t.find("planSchema") + 250]:
    print("already has premium_studio in schema")
else:
    # fallback insert after plus
    t2 = t.replace('"plus",\n  "studio",', '"plus",\n  "premium_studio",\n  "studio",')
    if t2 == t:
        t2 = t.replace('"plus",', '"plus",\n  "premium_studio",', 1)
    t = t2
    print("fallback insert")

t = t.replace(
    "Annual billing is only available for Starter, Pro, and Ultra.",
    "Annual billing is only available for public plans (Starter, Plus, Pro, Premium Studio).",
)
t = t.replace(
    "Motio2edit uses one-time payments for Starter, Pro, and Ultra. ",
    "Motio2edit uses one-time payments for Starter, Plus, Pro, and Premium Studio. ",
)
p.write_text(t)
print("done")
