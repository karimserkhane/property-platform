"""Satellite ground-change signal on the project sheet, read from stored measurements (B07)."""

import os
from datetime import UTC, datetime

import pytest
from django.utils import timezone

if os.environ.get("PROPERTY_PLATFORM_TEST_POSTGIS") != "1":
    pytest.skip("The activity signal reads stored measurements", allow_module_level=True)

from test_construction_activity_postgis import (  # noqa: E402
    MEASURED,
    capture,
    finished_run,
    linked,  # noqa: F401
    reviewed,
    windows,
)

from property_platform.modules.evidence.projects import activity_import  # noqa: E402
from property_platform.modules.evidence.projects.activity_sheet import project_activity  # noqa: E402
from property_platform.modules.evidence.source_rights import public_rights  # noqa: E402

pytestmark = [pytest.mark.postgis, pytest.mark.django_db(transaction=True)]


def measure(link, result=MEASURED):
    run = finished_run("sentinel-activity:al-reem-island")
    before, after = windows(run)
    activity_import.record_measurement(
        run=run, target=reviewed(link), before=before, after=after, result=result
    )


def test_a_project_without_measurement_lists_no_parcel(linked):  # noqa: F811
    sheet = project_activity(linked.project)
    assert sheet == {
        "source": {
            "name": "Copernicus Sentinel-2 L2A",
            "url": activity_import.SOURCE_URL,
            "rights": public_rights(activity_import.SOURCE_URL),
        },
        "parcels": [],
    }


def test_the_latest_measurement_is_a_level_and_never_a_share(linked):  # noqa: F811
    measure(linked)
    [parcel] = project_activity(linked.project)["parcels"]
    assert (parcel["source_record_id"], parcel["area_basis"]) == ("1", "reviewed_parcel")
    latest = parcel["latest"]
    assert (latest["status"], latest["level"], latest["clear_pixels"]) == ("measured", "high", 100)
    assert latest["before_acquired_at"] < latest["after_acquired_at"]
    assert latest["after_window"]["url"].startswith("https://sentinel-cogs.example/")
    assert parcel["area_m2"] == 11_000
    assert not {"changed_share", "changed_pixels", "median_difference"} & set(latest)
    assert parcel["earlier"] == []


def test_earlier_scene_pairs_stay_readable_once_each_newest_first(linked):  # noqa: F811
    days = [datetime(2026, month, 4, 6, 50, tzinfo=UTC) for month in (10, 11, 12)]
    measure(linked)
    for before, after in ((days[0], days[1]), (days[1], days[2])):
        run = finished_run("sentinel-activity:al-reem-island")
        pair = [
            {
                "scene": {
                    "scene_id": f"S2C_40RBN_{day:%Y%m%d}_0_L2A",
                    "acquired_at": day,
                    "tile": "MGRS-40RBN",
                },
                "capture": capture(run, f"https://sentinel-cogs.example/{day:%Y%m%d}"),
            }
            for day in (before, after)
        ]
        activity_import.record_measurement(
            run=run,
            target=reviewed(linked),
            before=pair[0],
            after=pair[1],
            result=MEASURED | {"level": "low", "changed_share": 0.05, "changed_pixels": 5},
        )
    [parcel] = project_activity(linked.project)["parcels"]
    assert parcel["latest"]["after_acquired_at"] == days[2]
    assert [row["after_acquired_at"] for row in parcel["earlier"]] == [days[1], days[0]]
    assert [row["level"] for row in parcel["earlier"]] == ["low", "high"]
    assert not {"changed_share", "changed_pixels"} & set(parcel["earlier"][0])


def test_an_unmeasurable_pair_is_said_without_a_level(linked):  # noqa: F811
    measure(
        linked,
        MEASURED
        | {
            "status": "insufficient_clear_pixels",
            "clear_pixels": 10,
            "changed_pixels": None,
            "changed_share": None,
            "median_difference": None,
            "level": None,
        },
    )
    [parcel] = project_activity(linked.project)["parcels"]
    assert (parcel["latest"]["status"], parcel["latest"]["level"]) == (
        "insufficient_clear_pixels",
        None,
    )


def test_a_revoked_link_hides_its_measurement(linked):  # noqa: F811
    measure(linked)
    linked.active, linked.revoked_at = False, timezone.now()
    linked.revoked_by, linked.revocation_reason = "integration-test", "Wrong plot"
    linked.save(update_fields=["active", "revoked_at", "revoked_by", "revocation_reason"])
    assert project_activity(linked.project)["parcels"] == []
