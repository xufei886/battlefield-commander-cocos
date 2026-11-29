"""Validate serialized references without loading the editor."""
import json
import re
from collections import Counter
from pathlib import Path

ASSETS = Path(__file__).resolve().parents[1] / "assets"
ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
# Match the five sprite-frame subassets verified in cocos-engine tag 3.8.8.
# See KNOWN_ISSUES.md for authoritative paths and the pinned upstream commit.
ENGINE_FRAMES = {
    uuid + "@f9941" for uuid in (
        "20835ba4-6145-4fbc-a58a-051ce700aa3e", "544e49d6-3f05-4fa8-9a9e-091f98fc2ce8",
        "951249e0-9f16-456d-8b85-a6ca954da16b", "f12a23c4-b924-4322-a260-3d982428f1e8",
        "28765e2f-040a-4c65-8e8c-f9d0bb79d863",
    )
}


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def compressed(uuid):
    h = uuid.replace("-", "")
    parts = [int(h[i:i+3], 16) for i in range(5, 32, 3)]
    return h[:5] + "".join(ALPHABET[n >> 6] + ALPHABET[n & 63] for n in parts)


def objects(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from objects(child)
    elif isinstance(value, list):
        for child in value:
            yield from objects(child)


paths = {}
scripts = {}
for path in ASSETS.rglob("*"):
    if path.suffix == ".meta":
        assert path.with_suffix("").exists(), path
        continue
    meta = read(Path(str(path) + ".meta"))
    for obj in (meta, *meta.get("subMetas", {}).values()):
        if "uuid" in obj:
            assert obj["uuid"] not in paths, (path, obj["uuid"])
            paths[obj["uuid"]] = path
    if path.suffix == ".ts":
        scripts[compressed(meta["uuid"])] = path.stem


def typename(obj):
    return scripts.get(obj["__type__"], obj["__type__"])


def check_file(path):
    data = read(path)
    def resolve(ref):
        return data[ref["__id__"]]

    def typed(ref, kind):
        obj = resolve(ref)
        assert typename(obj) == kind, (kind, obj)
        return obj

    def prefab_field(instance, info):
        if not info:
            return instance
        asset = resolve(instance["_prefab"])["asset"]["__uuid__"]
        prefab = read(paths[asset])
        local_id, = resolve(info)["localID"]
        return next(obj for obj in prefab if any(
            ref and prefab[ref["__id__"]].get("fileId") == local_id
            for ref in (obj.get("__prefab"), obj.get("_prefab"))
        ))

    for obj in objects(data):
        if "__id__" in obj:
            assert 0 <= obj["__id__"] < len(data), obj
        if "__uuid__" in obj:
            uuid = obj["__uuid__"]
            assert uuid in paths or (uuid in ENGINE_FRAMES and obj["__expectedType__"] == "cc.SpriteFrame"), obj

    counts = Counter(typename(x) for x in data)
    for idx, obj in enumerate(data):
        t = typename(obj)
        assert obj["__type__"].startswith("cc.") or obj["__type__"] in scripts or t in (
            "UnitPrefabBinding", "BuildingCardBinding", "CCPropertyOverrideInfo"), t
        for ref in obj.get("_components", []):
            assert resolve(ref)["node"] == {"__id__":idx}, (idx, ref)
        for ref in obj.get("_children", []):
            assert typed(ref, "cc.Node")["_parent"] == {"__id__":idx}, (idx, ref)

        if t == "cc.TargetOverrideInfo":
            source = prefab_field(resolve(obj["source"]), obj["sourceInfo"])
            target = prefab_field(resolve(obj["target"]), obj["targetInfo"])
            field, = obj["propertyPath"]
            expected = {"settingsPanel":"SettingsPanelController", "settingsButton":"cc.Button",
                        "closeButton":"cc.Button", "backMenuButton":"cc.Button",
                        "musicSource":"cc.AudioSource", "sfxSource":"cc.AudioSource"}[field]
            assert typename(target) == expected, (field, typename(target))
            assert field in source, (field, typename(source))
        elif t == "BattleSceneController":
            maps = {"Easy":(0,3,3), "Medium":(1,4,5), "Hard":(2,8,8), "TutorialScene":(0,2,1)}
            difficulty, bases, resources = maps[path.stem.split("_")[-1]]
            assert obj["debugDifficulty"] == difficulty
            actors = [typed(ref,"BaseActor") for ref in obj["bases"]]
            assert len(actors) == bases == len({a["actorId"] for a in actors})
            for base in actors:
                assert len(base["spawnPoints"]) == 4
                for ref in base["spawnPoints"]:
                    assert typed(ref,"cc.Node")["_parent"] == base["node"]
            typed(obj["cancelOrderButton"],"cc.Button")
            typed(obj["retargetButton"],"cc.Button")
            typed(obj["orderMarker"],"cc.Node")
            if path.stem == "TutorialScene":
                typed(obj["training"],"TrainingMission")
                assert obj["initialAiSpawnEachType"] == 0
                assert obj["initialPlayerSpawnEachType"] > 0
            assert len(obj["resourcePoints"]) == resources
            for ref in obj["resourcePoints"]:
                point = typed(ref,"ResourcePointActor")
                monster = next(x for x in data if typename(x) == "ResourcePointMonsterController" and x["node"] == point["node"])
                prefab = read(paths[monster["monsterPrefab"]["__uuid__"]])
                assert any(typename(x) == "MonsterActor" and x["node"] == prefab[0]["data"] for x in prefab)
            unit_names = ["Infantry","Archer","Heavy","Cavalry"]
            assert len(obj["unitPrefabs"]) == 4
            for slot, ref in enumerate(obj["unitPrefabs"]):
                binding = typed(ref,"UnitPrefabBinding")
                asset = paths[binding["prefab"]["__uuid__"]]
                assert binding["unitType"] == slot and asset.stem == "Unit_" + unit_names[slot]
                prefab = read(asset)
                assert any(typename(x) == "UnitActor" and x["node"] == prefab[0]["data"] for x in prefab)
            for field, kind in [("resultPanel","BattleResultPanelController"),("unitsRoot","cc.Node"),
                                ("confirmAttackButton","cc.Button"),("cancelAttackButton","cc.Button")]:
                typed(obj[field],kind)
            assert [typed(r,"UnitSelectionSlotView")["unitType"] for r in obj["selectionSlots"]] == list(range(4))
            assert obj["maxUnitsSafetyLimit"] == (48 if path.stem == "TutorialScene" else 500)
        elif t == "TrainingMission":
            assert path.stem == "TutorialScene"
            typed(obj["instruction"],"cc.Label")
            typed(obj["arrow"],"cc.Node")
            typed(obj["guideRoot"],"cc.Node")
            assert len(obj["targets"]) == 10
            for target in obj["targets"]: typed(target,"cc.Node")
        elif t == "BattleMapHud":
            for field, kind in [("cameraRig","BattleWorldCameraController"),("chart","cc.Graphics"),
                                ("home","cc.Button"),("alert","cc.Button"),("zoom","cc.Button")]:
                typed(obj[field],kind)
            assert paths[obj["marker"]["__uuid__"]].stem == "MiniMapMarker"
            battle = next(x for x in data if typename(x) == "BattleSceneController")
            assert obj["bases"] == battle["bases"] and obj["resources"] == battle["resourcePoints"]
        elif t == "SettingsOptions":
            for field in ("music","effects"):
                typed(typed(obj[field],"cc.Slider")["_handle"],"cc.Sprite")
            for field in ("mute","quality","replay"): typed(obj[field],"cc.Button")
        elif t == "BattleResultPanelController":
            typed(obj["details"],"cc.Label")
        elif t == "TutorialGuide":
            for field, kind in [("hint","cc.Label"),("action","cc.Button"),("actionText","cc.Label")]:
                typed(obj[field],kind)
            if path.stem != "TutorialScene":
                typed(obj["enterLesson"],"cc.Button")
                typed(obj["cue"],"cc.Node")
            assert resolve(resolve(obj["actionText"])["node"])["_parent"] == resolve(obj["action"])["node"]
        elif t == "BattleWorldCameraController":
            assert obj["inputArea"] == obj["worldRoot"]
            size = resolve(resolve(obj["mapContent"])["_components"][0])["_contentSize"]
            assert (size["width"],size["height"]) == (obj["mapWidth"],obj["mapHeight"])
        elif t == "MainMenuController":
            for field in ("upgradeSceneName","easyBattleSceneName","normalBattleSceneName","hardBattleSceneName"):
                assert path.with_name(obj[field]+".scene").exists()
        elif t == "UpgradeSceneController":
            assert sorted(typed(r,"BuildingCardBinding")["buildingType"] for r in obj["buildingCards"]) == list(range(6))
        elif t == "SettingsPanelController":
            for field in ["closeButton","backMenuButton","endBattleButton"]:
                typed(obj[field],"cc.Button")
    assert counts["TutorialGuide"] == int(path.stem in {"MainMenuScene","UpgradeScene","TutorialScene"})


files = sorted([*ASSETS.rglob("*.scene"), *ASSETS.rglob("*.prefab")])
for path in files:
    try:
        check_file(path)
    except Exception as error:
        raise RuntimeError(path) from error
print(f"{len(files)} scenes/prefabs, {len(scripts)} script metadata entries, {len(paths)} project UUIDs checked")

build = read(ASSETS.parent / "buildConfig_web-mobile.json")
assert build["platform"] == "web-mobile"
assert paths[build["startScene"]].stem == "MainMenuScene"
assert len(build["scenes"]) == 6
assert {paths[s["uuid"]] for s in build["scenes"]} == set(ASSETS.rglob("*.scene"))
for item in build["scenes"]:
    assert ASSETS.parent / item["url"].removeprefix("db://") == paths[item["uuid"]]
print("Web Mobile configuration: six scenes, MainMenuScene entry")
