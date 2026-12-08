"""Load the academy's initial 14 courses (and default settings) into the database.
Safe to re-run: existing courses (matched by name) are left untouched, so Admin edits are never overwritten.
  uv run python Scripts/seed_courses.py
"""
import asyncio
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select  # noqa: E402
from app.database import session_maker  # noqa: E402
from app.models import Course  # noqa: E402
from app.services import audit_service  # noqa: E402

# (name, duration_label, duration_months, description). Descriptions are starter text the Admin can edit.
COURSES = [
    ("Basic Computer Course", "2–3 months", 3, "Start from zero: typing, Windows, files and folders, Word, Excel and the internet."),
    ("Digital Marketing", "2 months", 2, "Promote a business online with social media, search and ads."),
    ("Graphic Designing", "2 months", 2, "Design logos, posters and social posts using professional tools."),
    ("Spoken English", "3 months", 3, "Speak with confidence at work, in interviews and in daily life."),
    ("Video Editing", "2 months", 2, "Cut, colour and export videos for social media and clients."),
    ("CIT", "6 months", 6, "A structured certificate course in information technology."),
    ("DIT", "12 months", 12, "Our longest diploma in information technology, taught step by step."),
    ("Shorthand", "6 months", 6, "Learn fast note-taking and transcription skills."),
    ("AutoCAD Designing", "3 months", 3, "Draw accurate 2D plans and technical drawings in AutoCAD."),
    ("Accounting Course", "2 months", 2, "Keep records, prepare entries and understand business accounts."),
    ("Artificial Intelligence (AI)", "2 months", 2, "Use AI tools well and understand how they work."),
    ("Programming Course", "2 months", 2, "Learn to think in code and build small working programs."),
    ("Website Designing", "Duration to be announced", None, "Build and publish simple, responsive websites."),
    ("Shopify Course", "2 months", 2, "Set up and run an online store on Shopify."),
]


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


async def seed() -> None:
    async with session_maker() as db:
        existing = set((await db.execute(select(Course.name))).scalars().all())
        added = []
        for order, (name, label, months, desc) in enumerate(COURSES):
            if name in existing:
                continue
            db.add(Course(name=name, slug=slugify(name), duration_label=label, duration_months=months,
                          description=desc, sort_order=order))
            added.append(name)
        if added:
            audit_service.record(db, actor=None, action="courses.seeded", entity_type="course", new={"added": added})
            await db.commit()
    print(f"Added {len(added)} course(s); {len(COURSES) - len(added)} already existed.")


if __name__ == "__main__":
    asyncio.run(seed())
