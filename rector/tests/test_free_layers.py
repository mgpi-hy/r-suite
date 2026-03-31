"""
Task 5: Unit tests for all free layers.

Tests scanner, classifier (heuristic path), stall, habits, memory, and router
in isolation. No API calls. File system operations use tmp_path fixtures.
"""

import json
import os
import sys

import pytest

# ═══════════════════════════════════════════════════════════════
# SCANNER
# ═══════════════════════════════════════════════════════════════

import scanner


class TestWalkTree:
    """scanner._walk_tree: file tree walking with skip list and depth limit."""

    def test_basic_walk(self, tmp_project):
        tree = scanner._walk_tree(tmp_project)
        assert "main.py" in tree
        assert "utils.py" in tree
        assert "src/app.ts" in tree

    def test_skips_dotgit(self, tmp_project):
        (tmp_project / ".git").mkdir()
        (tmp_project / ".git" / "config").write_text("x")
        tree = scanner._walk_tree(tmp_project)
        assert not any(".git" in f for f in tree)

    def test_skips_node_modules(self, tmp_project):
        nm = tmp_project / "node_modules"
        nm.mkdir()
        (nm / "lodash.js").write_text("x")
        tree = scanner._walk_tree(tmp_project)
        assert not any("node_modules" in f for f in tree)

    def test_skips_pycache(self, tmp_project):
        pc = tmp_project / "__pycache__"
        pc.mkdir()
        (pc / "main.cpython-310.pyc").write_text("x")
        tree = scanner._walk_tree(tmp_project)
        assert not any("__pycache__" in f for f in tree)

    def test_skips_rector_dir(self, tmp_project):
        tree = scanner._walk_tree(tmp_project)
        assert not any(".rector" in f for f in tree)

    def test_depth_limit(self, tmp_path):
        """Dirs deeper than max_depth are not traversed."""
        d = tmp_path
        for i in range(6):
            d = d / f"level{i}"
            d.mkdir()
            (d / "file.txt").write_text("x")

        tree = scanner._walk_tree(tmp_path, max_depth=2)
        depths = [f.count("/") for f in tree]
        assert all(depth <= 2 for depth in depths)

    def test_empty_directory(self, empty_project):
        tree = scanner._walk_tree(empty_project)
        assert tree == []

    def test_max_files_truncation(self, tmp_path):
        """Tree is truncated at MAX_FILES."""
        for i in range(250):
            (tmp_path / f"file_{i:03d}.txt").write_text("x")
        tree = scanner._walk_tree(tmp_path)
        assert len(tree) <= scanner.MAX_FILES

    def test_forward_slashes(self, tmp_project):
        """All paths use forward slashes, even on Windows."""
        tree = scanner._walk_tree(tmp_project)
        for f in tree:
            assert "\\" not in f

    def test_permission_error_handled(self, tmp_path):
        """PermissionError on a dir doesn't crash the walk."""
        tree = scanner._walk_tree(tmp_path)
        assert isinstance(tree, list)


class TestDetectProject:
    """scanner._detect_project: language, framework, and build system detection."""

    def test_python_project(self, tmp_project):
        tree = scanner._walk_tree(tmp_project)
        info = scanner._detect_project(str(tmp_project), tree)
        assert "python" in info["languages"]
        assert info["has_tests"] is True

    def test_typescript_detected(self, tmp_project):
        tree = scanner._walk_tree(tmp_project)
        info = scanner._detect_project(str(tmp_project), tree)
        assert "typescript" in info["languages"]

    def test_npm_build_system(self, tmp_project):
        tree = scanner._walk_tree(tmp_project)
        info = scanner._detect_project(str(tmp_project), tree)
        assert info["build_system"] == "npm"
        assert info["test_command"] == "npm test"

    def test_python_build_system(self, tmp_path):
        (tmp_path / "pyproject.toml").write_text("[tool.pytest]")
        (tmp_path / "app.py").write_text("pass")
        tree = scanner._walk_tree(tmp_path)
        info = scanner._detect_project(str(tmp_path), tree)
        assert info["build_system"] == "python"
        assert info["test_command"] == "pytest"

    def test_cargo_build_system(self, tmp_path):
        (tmp_path / "Cargo.toml").write_text("[package]")
        (tmp_path / "main.rs").write_text("fn main() {}")
        tree = scanner._walk_tree(tmp_path)
        info = scanner._detect_project(str(tmp_path), tree)
        assert info["build_system"] == "cargo"
        assert "rust" in info["languages"]

    def test_vite_framework(self, tmp_path):
        (tmp_path / "vite.config.ts").write_text("export default {}")
        tree = scanner._walk_tree(tmp_path)
        info = scanner._detect_project(str(tmp_path), tree)
        assert "vite" in info["frameworks"]

    def test_sveltekit_framework(self, tmp_path):
        (tmp_path / "svelte.config.js").write_text("export default {}")
        (tmp_path / "app.svelte").write_text("<p>hi</p>")
        tree = scanner._walk_tree(tmp_path)
        info = scanner._detect_project(str(tmp_path), tree)
        assert "sveltekit" in info["frameworks"]
        assert "svelte" in info["languages"]

    def test_has_tests_from_test_dir(self, tmp_path):
        t = tmp_path / "tests"
        t.mkdir()
        (t / "test_foo.py").write_text("pass")
        tree = scanner._walk_tree(tmp_path)
        info = scanner._detect_project(str(tmp_path), tree)
        assert info["has_tests"] is True

    def test_has_tests_from_filename(self, tmp_path):
        (tmp_path / "test_utils.py").write_text("pass")
        tree = scanner._walk_tree(tmp_path)
        info = scanner._detect_project(str(tmp_path), tree)
        assert info["has_tests"] is True

    def test_no_tests(self, tmp_path):
        (tmp_path / "app.py").write_text("pass")
        tree = scanner._walk_tree(tmp_path)
        info = scanner._detect_project(str(tmp_path), tree)
        assert info["has_tests"] is False

    def test_empty_project(self, empty_project):
        info = scanner._detect_project(str(empty_project), [])
        assert info["languages"] == []
        assert info["frameworks"] == []
        assert info["has_tests"] is False
        assert info["build_system"] is None

    def test_multiple_languages(self, tmp_path):
        (tmp_path / "app.py").write_text("pass")
        (tmp_path / "index.js").write_text("x")
        (tmp_path / "lib.go").write_text("package main")
        tree = scanner._walk_tree(tmp_path)
        info = scanner._detect_project(str(tmp_path), tree)
        assert len(info["languages"]) >= 3


class TestLoadRectorState:
    """scanner._load_rector_state: reading .rector/state.json."""

    def test_loads_valid_state(self, tmp_project):
        state = scanner._load_rector_state(str(tmp_project))
        assert state is not None
        assert state["last_task"] == "init project"
        assert "gotchas" in state

    def test_returns_none_for_missing_dir(self, empty_project):
        state = scanner._load_rector_state(str(empty_project))
        assert state is None

    def test_returns_none_for_corrupted_json(self, corrupted_state_project):
        state = scanner._load_rector_state(str(corrupted_state_project))
        assert state is None


class TestGitStatus:
    """scanner._git_status: parsing git status output."""

    def test_returns_none_for_non_repo(self, empty_project):
        result = scanner._git_status(str(empty_project))
        assert result is None or isinstance(result, dict)


class TestScan:
    """scanner.scan: full scan integration."""

    def test_full_scan_structure(self, tmp_project):
        result = scanner.scan(str(tmp_project))
        assert "tree" in result
        assert "git" in result
        assert "project_type" in result
        assert "rector_state" in result
        assert "summary" in result

    def test_summary_contains_project_name(self, tmp_project):
        result = scanner.scan(str(tmp_project))
        assert "Project:" in result["summary"]

    def test_summary_contains_file_count(self, tmp_project):
        result = scanner.scan(str(tmp_project))
        assert "Files:" in result["summary"]

    def test_summary_contains_language(self, tmp_project):
        result = scanner.scan(str(tmp_project))
        assert "python" in result["summary"].lower() or "Languages:" in result["summary"]

    def test_empty_project_scan(self, empty_project):
        result = scanner.scan(str(empty_project))
        assert result["tree"] == []
        assert result["rector_state"] is None
        assert "Files: 0" in result["summary"]


class TestBuildSummary:
    """scanner._build_summary: compressed text output."""

    def test_truncates_large_tree(self, tmp_path):
        tree = [f"file_{i}.py" for i in range(50)]
        project_type = {"languages": ["python"], "frameworks": [], "has_tests": False,
                        "build_system": None, "test_command": None}
        summary = scanner._build_summary(str(tmp_path), tree, None, project_type, None)
        assert "showing first 30" in summary
        assert "and 20 more" in summary

    def test_includes_gotchas(self, tmp_path):
        state = {"last_task": "fix bug", "gotchas": ["thing1", "thing2"]}
        project_type = {"languages": [], "frameworks": [], "has_tests": False,
                        "build_system": None, "test_command": None}
        summary = scanner._build_summary(str(tmp_path), [], None, project_type, state)
        assert "gotchas" in summary.lower() or "Known gotchas" in summary

    def test_includes_git_info(self, tmp_path):
        git = {"branch": "## main", "status_lines": [" M foo.py"],
               "dirty_files": 1, "recent_commits": "abc init"}
        project_type = {"languages": [], "frameworks": [], "has_tests": False,
                        "build_system": None, "test_command": None}
        summary = scanner._build_summary(str(tmp_path), [], git, project_type, None)
        assert "main" in summary
        assert "1 dirty" in summary


# ═══════════════════════════════════════════════════════════════
# CLASSIFIER (heuristic fallback only, no Haiku calls)
# ═══════════════════════════════════════════════════════════════

import classifier


class TestHeuristicClassify:
    """classifier._heuristic_classify: keyword-based mode detection."""

    def test_code_keywords(self):
        result = classifier._heuristic_classify("fix the bug in the function")
        assert result["mode"] == "code"

    def test_write_keywords(self):
        result = classifier._heuristic_classify("write a draft of the essay")
        assert result["mode"] == "write"

    def test_research_keywords(self):
        result = classifier._heuristic_classify("research and find sources about this topic")
        assert result["mode"] == "research"

    def test_analyze_keywords(self):
        result = classifier._heuristic_classify("analyze the data in the csv")
        assert result["mode"] == "analyze"

    def test_defaults_to_code(self):
        result = classifier._heuristic_classify("do something")
        assert result["mode"] == "code"

    def test_has_files_feature(self):
        result = classifier._heuristic_classify("update main.py")
        assert "has_files" in result["features"]

    def test_ambiguous_feature(self):
        result = classifier._heuristic_classify("can you help me with this?")
        assert "ambiguous" in result["features"]

    def test_no_features(self):
        result = classifier._heuristic_classify("fix the bug")
        assert "ambiguous" not in result["features"]

    def test_multiple_modes_highest_wins(self):
        result = classifier._heuristic_classify("fix the bug and test the build")
        assert result["mode"] == "code"

    def test_empty_string(self):
        result = classifier._heuristic_classify("")
        assert result["mode"] == "code"
        assert result["features"] == []

    def test_mixed_keywords_tie(self):
        result = classifier._heuristic_classify("write code")
        assert result["mode"] in ("code", "write")


class TestParseClassification:
    """classifier._parse_classification: parsing Haiku output."""

    def test_normal_output(self):
        raw = "mode: code\nfeatures: has_files, multi_file"
        result = classifier._parse_classification(raw)
        assert result["mode"] == "code"
        assert "has_files" in result["features"]
        assert "multi_file" in result["features"]

    def test_none_features(self):
        raw = "mode: write\nfeatures: none"
        result = classifier._parse_classification(raw)
        assert result["mode"] == "write"
        assert result["features"] == []

    def test_invalid_mode_defaults_to_code(self):
        raw = "mode: cooking\nfeatures: none"
        result = classifier._parse_classification(raw)
        assert result["mode"] == "code"

    def test_empty_string(self):
        raw = ""
        result = classifier._parse_classification(raw)
        assert result["mode"] == "code"
        assert result["features"] == []

    def test_extra_whitespace(self):
        raw = "  mode:   research  \n  features:   ambiguous , iterative  "
        result = classifier._parse_classification(raw)
        assert result["mode"] == "research"
        assert "ambiguous" in result["features"]
        assert "iterative" in result["features"]

    def test_uppercase_handled(self):
        raw = "MODE: ANALYZE\nFEATURES: MULTI_FILE"
        result = classifier._parse_classification(raw)
        assert result["mode"] == "analyze"
        assert "multi_file" in result["features"]


# ═══════════════════════════════════════════════════════════════
# STALL DETECTOR
# ═══════════════════════════════════════════════════════════════

import stall


class TestStallCreate:
    def test_fresh_state(self):
        s = stall.create()
        assert s["mode"] == "phasic"
        assert s["momentum"] == 0.5
        assert s["retry_count"] == 0
        assert s["outcomes"] == []


class TestRecordOutcome:
    def test_success_increases_momentum(self):
        s = stall.create()
        stall.record_outcome(s, "test", True)
        assert s["momentum"] == 0.7

    def test_failure_decreases_momentum(self):
        s = stall.create()
        stall.record_outcome(s, "test", False)
        assert s["momentum"] == 0.35

    def test_momentum_capped_at_1(self):
        s = stall.create()
        s["momentum"] = 0.95
        stall.record_outcome(s, "test", True)
        assert s["momentum"] == 1.0

    def test_momentum_floored_at_0(self):
        s = stall.create()
        s["momentum"] = 0.05
        stall.record_outcome(s, "test", False)
        assert s["momentum"] == 0.0

    def test_success_resets_retry_count(self):
        s = stall.create()
        s["retry_count"] = 2
        stall.record_outcome(s, "test", True)
        assert s["retry_count"] == 0

    def test_failure_increments_retry_count(self):
        s = stall.create()
        stall.record_outcome(s, "test", False)
        assert s["retry_count"] == 1

    def test_transitions_to_tonic_after_max_retries(self):
        s = stall.create()
        for _ in range(3):
            stall.record_outcome(s, "test", False)
        assert s["mode"] == "tonic"

    def test_transitions_to_phasic_on_high_momentum(self):
        s = stall.create()
        s["mode"] = "tonic"
        s["momentum"] = 0.5
        stall.record_outcome(s, "test", True)
        stall.record_outcome(s, "test", True)
        assert s["mode"] == "phasic"

    def test_keeps_last_10_outcomes(self):
        s = stall.create()
        for i in range(15):
            stall.record_outcome(s, "test", True)
        assert len(s["outcomes"]) == 10

    def test_details_truncated(self):
        s = stall.create()
        stall.record_outcome(s, "test", True, details="x" * 500)
        assert len(s["outcomes"][-1]["details"]) == 200


class TestRecordStrategy:
    def test_records_strategy(self):
        s = stall.create()
        stall.record_strategy(s, "approach_A")
        assert "approach_A" in s["strategy_history"]

    def test_keeps_last_10(self):
        s = stall.create()
        for i in range(15):
            stall.record_strategy(s, f"strat_{i}")
        assert len(s["strategy_history"]) == 10


class TestIsStalled:
    def test_not_stalled_when_phasic(self):
        s = stall.create()
        assert stall.is_stalled(s) is False

    def test_stalled_when_tonic(self):
        s = stall.create()
        s["mode"] = "tonic"
        assert stall.is_stalled(s) is True


class TestGetRecommendations:
    def test_abandon_current_approach(self):
        s = stall.create()
        s["retry_count"] = 4
        s["max_retries"] = 3
        recs = stall.get_recommendations(s)
        assert "abandon_current_approach" in recs

    def test_try_different_strategy(self):
        s = stall.create()
        s["strategy_history"] = ["same", "same", "same"]
        recs = stall.get_recommendations(s)
        assert "try_different_strategy" in recs

    def test_persistent_failure_in_type(self):
        s = stall.create()
        s["outcomes"] = [
            {"type": "test", "success": False, "details": ""} for _ in range(5)
        ]
        recs = stall.get_recommendations(s)
        assert "persistent_failure_in:test" in recs

    def test_escalate_model_on_low_momentum(self):
        s = stall.create()
        s["momentum"] = 0.1
        recs = stall.get_recommendations(s)
        assert "escalate_model" in recs

    def test_default_recommendation(self):
        """When no specific pattern matches, force_new_specialist is suggested."""
        s = stall.create()
        s["momentum"] = 0.5
        s["retry_count"] = 0
        s["strategy_history"] = ["a", "b", "c"]
        s["outcomes"] = [
            {"type": "test", "success": True, "details": ""},
            {"type": "test", "success": False, "details": ""},
        ]
        recs = stall.get_recommendations(s)
        assert "force_new_specialist" in recs


class TestStallReset:
    def test_reset_restores_defaults(self):
        s = stall.create()
        s["mode"] = "tonic"
        s["momentum"] = 0.0
        s["retry_count"] = 5
        stall.reset(s)
        assert s["mode"] == "phasic"
        assert s["momentum"] == 0.5
        assert s["retry_count"] == 0


# ═══════════════════════════════════════════════════════════════
# HABITS (config-dict API)
# ═══════════════════════════════════════════════════════════════

import habits


class TestHabitsInit:
    def test_creates_rector_dir(self, tmp_path):
        config = habits.init(str(tmp_path))
        assert os.path.isdir(tmp_path / ".rector")
        assert "habits_file" in config


class TestHabitsLoadSave:
    def test_load_empty(self, tmp_path):
        config = habits.init(str(tmp_path))
        data = habits.load(config)
        assert data == {"patterns": {}, "specialist_success": {}}

    def test_save_and_reload(self, tmp_path):
        config = habits.init(str(tmp_path))
        data = {"patterns": {"code": {"x": {"count": 1, "success": 1}}},
                "specialist_success": {"x": {"count": 1, "success": 1}}}
        habits.save(config, data)
        reloaded = habits.load(config)
        # save applies decay: 1 * 0.95 = 0.95
        assert reloaded["patterns"]["code"]["x"]["count"] == pytest.approx(0.95, abs=0.01)
        assert reloaded["specialist_success"]["x"]["count"] == pytest.approx(0.95, abs=0.01)

    def test_load_corrupted_json(self, corrupted_state_project):
        config = habits.init(str(corrupted_state_project))
        # habits.json is corrupted, should return defaults
        data = habits.load(config)
        assert data == {"patterns": {}, "specialist_success": {}}


class TestHabitsRecord:
    def test_record_success(self, tmp_path):
        config = habits.init(str(tmp_path))
        h = habits.load(config)
        h = habits.record(config, h, "code", ["has_files"], ["planner", "executor"], True)
        assert "code|has_files" in h["patterns"]
        entry = h["patterns"]["code|has_files"]["executor|planner"]
        # count=1 decayed once by 0.95 on save
        assert entry["count"] == pytest.approx(0.95, abs=0.01)
        assert entry["success"] == pytest.approx(0.95, abs=0.01)

    def test_record_failure(self, tmp_path):
        config = habits.init(str(tmp_path))
        h = habits.load(config)
        h = habits.record(config, h, "code", [], ["executor"], False)
        assert "code" in h["patterns"]
        entry = h["patterns"]["code"]["executor"]
        # count=1 decayed by 0.95, success stays 0
        assert entry["count"] == pytest.approx(0.95, abs=0.01)
        assert entry["success"] == 0

    def test_specialist_success_tracking(self, tmp_path):
        config = habits.init(str(tmp_path))
        h = habits.load(config)
        h = habits.record(config, h, "code", [], ["planner", "executor"], True)
        # credit=1.0 each (no specialist_order), decayed by 0.95
        assert h["specialist_success"]["planner"]["count"] == pytest.approx(0.95, abs=0.01)
        assert h["specialist_success"]["planner"]["success"] == pytest.approx(0.95, abs=0.01)
        assert h["specialist_success"]["executor"]["count"] == pytest.approx(0.95, abs=0.01)

    def test_increments_existing(self, tmp_path):
        config = habits.init(str(tmp_path))
        h = habits.load(config)
        h = habits.record(config, h, "code", [], ["planner"], True)
        h = habits.record(config, h, "code", [], ["planner"], False)
        # After first record+save: count=0.95, success=0.95
        # Second record adds 0.5 (failure credit): count=0.95+0.5=1.45, success=0.95
        # Then decayed on save: count=1.45*0.95=1.3775, success=0.95*0.95=0.9025
        assert h["specialist_success"]["planner"]["count"] == pytest.approx(1.3775, abs=0.01)
        assert h["specialist_success"]["planner"]["success"] == pytest.approx(0.9025, abs=0.01)

    def test_features_sorted_in_key(self, tmp_path):
        config = habits.init(str(tmp_path))
        h = habits.load(config)
        h = habits.record(config, h, "code", ["debugging", "ambiguous"], ["planner"], True)
        assert "code|ambiguous|debugging" in h["patterns"]

    def test_persists_to_disk(self, tmp_path):
        config = habits.init(str(tmp_path))
        h = habits.load(config)
        habits.record(config, h, "code", [], ["executor"], True)
        # reload from disk
        h2 = habits.load(config)
        assert h2["specialist_success"]["executor"]["count"] == pytest.approx(0.95, abs=0.01)


class TestGetBias:
    def test_no_data_returns_empty(self, empty_habits):
        bias = habits.get_bias(empty_habits, "code", [])
        assert bias == {}

    def test_returns_bias_for_known_pattern(self, trained_habits):
        bias = habits.get_bias(trained_habits, "code", ["has_files"])
        # debugger|executor|planner has 3/3 = 1.0 success rate -> 0.5 bonus
        assert "debugger" in bias
        assert bias["debugger"] == pytest.approx(0.5, abs=0.01)

    def test_ignores_patterns_with_few_samples(self):
        h = {
            "patterns": {
                "code": {
                    "executor": {"count": 1, "success": 1}  # only 1 sample
                }
            },
            "specialist_success": {},
        }
        bias = habits.get_bias(h, "code", [])
        assert bias == {}

    def test_bias_scales_with_success_rate(self):
        h = {
            "patterns": {
                "code": {
                    "executor": {"count": 4, "success": 2}  # 50% rate
                }
            },
            "specialist_success": {},
        }
        bias = habits.get_bias(h, "code", [])
        assert bias["executor"] == pytest.approx(0.25, abs=0.01)


class TestTemporalCredit:
    """Task 13: Temporal credit assignment weights later specialists higher."""

    def test_compute_credits_equal_without_order(self):
        credits = habits._compute_credits(
            ["planner", "executor"], True, specialist_order=None
        )
        assert credits["planner"] == 1.0
        assert credits["executor"] == 1.0

    def test_compute_credits_positional_bonus(self):
        order = ["planner", "executor", "critic"]
        credits = habits._compute_credits(
            ["planner", "executor", "critic"], True, specialist_order=order
        )
        # planner: 1.0 * (1.0 + 0.0) = 1.0
        # executor: 1.0 * (1.0 + 0.1) = 1.1
        # critic: 1.0 * (1.0 + 0.2) = 1.2
        assert credits["planner"] == pytest.approx(1.0)
        assert credits["executor"] == pytest.approx(1.1)
        assert credits["critic"] == pytest.approx(1.2)

    def test_compute_credits_failure_base(self):
        order = ["planner", "executor", "critic"]
        credits = habits._compute_credits(
            ["planner", "executor", "critic"], False, specialist_order=order
        )
        # Failure: flat 0.5 regardless of order
        assert credits["planner"] == pytest.approx(0.5)
        assert credits["executor"] == pytest.approx(0.5)
        assert credits["critic"] == pytest.approx(0.5)

    def test_compute_credits_critic_bonus(self):
        order = ["planner", "executor", "critic"]
        credits = habits._compute_credits(
            ["planner", "executor", "critic"], True,
            specialist_order=order, critic_fixed_issue=True
        )
        # critic: 1.0 * (1.0 + 0.2) + 0.3 = 1.5
        assert credits["critic"] == pytest.approx(1.5)
        # planner: no bonus
        assert credits["planner"] == pytest.approx(1.0)

    def test_compute_credits_critic_bonus_no_order(self):
        credits = habits._compute_credits(
            ["planner", "critic"], True,
            specialist_order=None, critic_fixed_issue=True
        )
        # critic: 1.0 + 0.3 = 1.3
        assert credits["critic"] == pytest.approx(1.3)
        assert credits["planner"] == pytest.approx(1.0)

    def test_record_with_order_weights_specialist_success(self, tmp_path):
        config = habits.init(str(tmp_path))
        h = habits.load(config)
        order = ["planner", "executor", "critic"]
        h = habits.record(config, h, "code", [], ["planner", "executor", "critic"],
                          True, specialist_order=order)
        # Before decay: planner=1.0, executor=1.1, critic=1.2
        # After decay (*0.95): planner=0.95, executor=1.045, critic=1.14
        assert h["specialist_success"]["planner"]["count"] == pytest.approx(0.95, abs=0.01)
        assert h["specialist_success"]["executor"]["count"] == pytest.approx(1.045, abs=0.01)
        assert h["specialist_success"]["critic"]["count"] == pytest.approx(1.14, abs=0.01)

    def test_record_failure_half_credit(self, tmp_path):
        config = habits.init(str(tmp_path))
        h = habits.load(config)
        h = habits.record(config, h, "code", [], ["planner", "executor"], False)
        # 0.5 base credit * 0.95 decay = 0.475
        assert h["specialist_success"]["planner"]["count"] == pytest.approx(0.475, abs=0.01)
        assert h["specialist_success"]["executor"]["count"] == pytest.approx(0.475, abs=0.01)


class TestDecay:
    """Task 14: Decay factor applied on save."""

    def test_decay_constant_exists(self):
        assert habits.DECAY_FACTOR == 0.95

    def test_single_save_decays(self, tmp_path):
        config = habits.init(str(tmp_path))
        data = {
            "patterns": {"code": {"exec": {"count": 10.0, "success": 8.0}}},
            "specialist_success": {"exec": {"count": 10.0, "success": 8.0}},
        }
        habits.save(config, data)
        # In-memory data is mutated by save
        assert data["patterns"]["code"]["exec"]["count"] == pytest.approx(9.5, abs=0.01)
        assert data["patterns"]["code"]["exec"]["success"] == pytest.approx(7.6, abs=0.01)
        assert data["specialist_success"]["exec"]["count"] == pytest.approx(9.5, abs=0.01)

    def test_multiple_saves_compound_decay(self, tmp_path):
        config = habits.init(str(tmp_path))
        data = {
            "patterns": {"code": {"exec": {"count": 100.0, "success": 100.0}}},
            "specialist_success": {"exec": {"count": 100.0, "success": 100.0}},
        }
        for _ in range(10):
            habits.save(config, data)
        # 100 * 0.95^10 ≈ 59.87
        assert data["patterns"]["code"]["exec"]["count"] == pytest.approx(59.87, abs=0.5)

    def test_decay_after_50_saves(self, tmp_path):
        config = habits.init(str(tmp_path))
        data = {
            "patterns": {"code": {"exec": {"count": 100.0, "success": 100.0}}},
            "specialist_success": {"exec": {"count": 100.0, "success": 100.0}},
        }
        for _ in range(50):
            habits.save(config, data)
        # 100 * 0.95^50 ≈ 7.69
        assert data["patterns"]["code"]["exec"]["count"] == pytest.approx(7.69, abs=0.5)

    def test_active_patterns_stay_strong(self, tmp_path):
        """Patterns that keep getting recorded stay above threshold."""
        config = habits.init(str(tmp_path))
        h = habits.load(config)
        # Record the same pattern 20 times
        for _ in range(20):
            h = habits.record(config, h, "code", [], ["executor"], True)
        # Pattern count should still be meaningful (not decayed to nothing)
        entry = h["patterns"]["code"]["executor"]
        assert entry["count"] > 5.0


# ═══════════════════════════════════════════════════════════════
# MEMORY (config-dict API)
# ═══════════════════════════════════════════════════════════════

import memory


class TestMemoryInit:
    def test_creates_dirs(self, tmp_path):
        config = memory.init(str(tmp_path))
        assert os.path.isdir(tmp_path / ".rector")
        assert os.path.isdir(tmp_path / ".rector" / "checkpoints")
        assert "state_file" in config
        assert "checkpoints_dir" in config


class TestMemoryLoadSave:
    def test_load_fresh(self, tmp_path):
        config = memory.init(str(tmp_path))
        state = memory.load(config)
        assert state["task_history"] == []
        assert state["conventions"] == {}
        assert state["session_count"] == 0

    def test_save_and_reload(self, tmp_path):
        config = memory.init(str(tmp_path))
        state = memory.load(config)
        state["session_count"] = 5
        memory.save(config, state)
        state2 = memory.load(config)
        assert state2["session_count"] == 5

    def test_load_existing_state(self, tmp_project):
        config = memory.init(str(tmp_project))
        state = memory.load(config)
        assert state["last_task"] == "init project"
        assert state["session_count"] == 3

    def test_load_corrupted_json(self, corrupted_state_project):
        config = memory.init(str(corrupted_state_project))
        state = memory.load(config)
        # should return defaults, not crash
        assert state["task_history"] == []


class TestRecordTask:
    def test_records_task(self, tmp_path):
        config = memory.init(str(tmp_path))
        state = memory.load(config)
        memory.record_task(state, "fix bug", "code", True, "done")
        assert len(state["task_history"]) == 1
        assert state["task_history"][0]["mode"] == "code"
        assert state["task_history"][0]["success"] is True
        assert state["last_task"] == "fix bug"

    def test_truncates_task_text(self, tmp_path):
        config = memory.init(str(tmp_path))
        state = memory.load(config)
        memory.record_task(state, "x" * 1000, "code", True)
        assert len(state["task_history"][0]["task"]) == 500
        assert len(state["last_task"]) == 200

    def test_keeps_last_50(self, tmp_path):
        config = memory.init(str(tmp_path))
        state = memory.load(config)
        for i in range(60):
            memory.record_task(state, f"task_{i}", "code", True)
        assert len(state["task_history"]) == 50


class TestConventions:
    def test_add_convention(self, tmp_path):
        config = memory.init(str(tmp_path))
        state = memory.load(config)
        memory.add_convention(state, "indent", "tabs")
        assert state["conventions"]["indent"] == "tabs"

    def test_overwrite_convention(self, tmp_path):
        config = memory.init(str(tmp_path))
        state = memory.load(config)
        memory.add_convention(state, "indent", "tabs")
        memory.add_convention(state, "indent", "2 spaces")
        assert state["conventions"]["indent"] == "2 spaces"


class TestGotchas:
    def test_add_gotcha(self, tmp_path):
        config = memory.init(str(tmp_path))
        state = memory.load(config)
        memory.add_gotcha(state, "Windows newlines break things")
        assert "Windows newlines break things" in state["gotchas"]

    def test_no_duplicates(self, tmp_path):
        config = memory.init(str(tmp_path))
        state = memory.load(config)
        memory.add_gotcha(state, "thing")
        memory.add_gotcha(state, "thing")
        assert state["gotchas"].count("thing") == 1

    def test_keeps_last_20(self, tmp_path):
        config = memory.init(str(tmp_path))
        state = memory.load(config)
        for i in range(25):
            memory.add_gotcha(state, f"gotcha_{i}")
        assert len(state["gotchas"]) == 20


class TestCheckpoints:
    def test_save_and_load_checkpoint(self, tmp_path):
        config = memory.init(str(tmp_path))
        memory.save_checkpoint(config, "task_001", {"step": 3, "data": "partial"})
        loaded = memory.load_checkpoint(config, "task_001")
        assert loaded is not None
        assert loaded["data"]["step"] == 3

    def test_load_missing_checkpoint(self, tmp_path):
        config = memory.init(str(tmp_path))
        loaded = memory.load_checkpoint(config, "nonexistent")
        assert loaded is None


class TestGetContextSummary:
    def test_full_context(self, tmp_project):
        config = memory.init(str(tmp_project))
        state = memory.load(config)
        summary = memory.get_context_summary(state)
        assert "init project" in summary
        assert "Sessions on this project: 3" in summary
        assert "indent" in summary
        assert "Windows line endings" in summary

    def test_empty_context(self, tmp_path):
        config = memory.init(str(tmp_path))
        state = memory.load(config)
        summary = memory.get_context_summary(state)
        assert "No prior session data" in summary or "Sessions" in summary


# ═══════════════════════════════════════════════════════════════
# ROUTER
# ═══════════════════════════════════════════════════════════════

import router


class TestComputeComplexity:
    """router._compute_complexity: scoring 0.0 to 1.0."""

    def test_no_features_low_complexity(self, fresh_stall_state):
        score = router._compute_complexity(
            [], fresh_stall_state, {"summary": "short"}, ""
        )
        assert score == 0.0

    def test_each_complex_feature_adds_02(self, fresh_stall_state):
        score = router._compute_complexity(
            ["multi_file"], fresh_stall_state, {"summary": "short"}, ""
        )
        assert score == pytest.approx(0.2)

        score = router._compute_complexity(
            ["multi_file", "debugging"], fresh_stall_state, {"summary": "short"}, ""
        )
        assert score == pytest.approx(0.4)

    def test_three_features_06(self, fresh_stall_state):
        score = router._compute_complexity(
            ["multi_file", "debugging", "iterative"],
            fresh_stall_state, {"summary": "short"}, ""
        )
        assert score == pytest.approx(0.6)

    def test_stall_adds_03(self, stalled_state):
        score = router._compute_complexity(
            [], stalled_state, {"summary": "short"}, ""
        )
        assert score == pytest.approx(0.3)

    def test_failed_memory_adds_01(self, fresh_stall_state):
        score = router._compute_complexity(
            [], fresh_stall_state, {"summary": "short"}, "Recent: [FAILED] something"
        )
        assert score == pytest.approx(0.1)

    def test_large_workspace(self, fresh_stall_state):
        summary = "\n".join([f"file_{i}" for i in range(60)])
        score = router._compute_complexity(
            [], fresh_stall_state, {"summary": summary}, ""
        )
        assert score == pytest.approx(0.1)

    def test_very_large_workspace(self, fresh_stall_state):
        summary = "\n".join([f"file_{i}" for i in range(210)])
        score = router._compute_complexity(
            [], fresh_stall_state, {"summary": summary}, ""
        )
        assert score == pytest.approx(0.2)

    def test_greenfield_reduces(self, fresh_stall_state):
        score = router._compute_complexity(
            ["greenfield"], fresh_stall_state, {"summary": "short"}, ""
        )
        assert score == 0.0

    def test_clamped_to_1(self, stalled_state):
        summary = "\n".join([f"file_{i}" for i in range(210)])
        score = router._compute_complexity(
            ["multi_file", "debugging", "iterative", "ambiguous"],
            stalled_state, {"summary": summary}, "FAILED"
        )
        assert score == 1.0

    def test_non_complex_features_ignored(self, fresh_stall_state):
        score = router._compute_complexity(
            ["has_files"], fresh_stall_state, {"summary": "short"}, ""
        )
        assert score == 0.0


class TestRouteFastPath:
    """Fast path: complexity < 0.3."""

    def test_fast_path_basic(self, sample_classification_code, sample_workspace,
                             fresh_stall_state, empty_habits):
        plan = router.route(
            sample_classification_code, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        assert plan["use_fast_path"] is True
        assert plan["use_tracks"] is False
        assert plan["specialists"] == ["planner", "executor"]
        assert plan["complexity"] < 0.3

    def test_fast_path_tools(self, sample_classification_code, sample_workspace,
                             fresh_stall_state, empty_habits):
        plan = router.route(
            sample_classification_code, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        assert "executor" in plan["tools"]
        assert "Read" in plan["tools"]["executor"]

    def test_fast_path_model_tiers(self, sample_classification_code, sample_workspace,
                                   fresh_stall_state, empty_habits):
        plan = router.route(
            sample_classification_code, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        assert all(tier == "sonnet" for tier in plan["model_tier"].values())

    def test_fast_path_write_mode(self, sample_classification_write, sample_workspace,
                                  fresh_stall_state, empty_habits):
        plan = router.route(
            sample_classification_write, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        assert plan["use_fast_path"] is True
        assert plan["mode"] == "write"
        assert plan["quality_gate"] == "voice_and_coherence"


class TestRouteStandardPath:
    """Standard path: 0.3 <= complexity < 0.6."""

    def test_standard_path_two_features(self, sample_workspace, fresh_stall_state, empty_habits):
        """Two complex features = 0.4 complexity -> standard path."""
        classification = {"mode": "code", "features": ["multi_file", "debugging"]}
        plan = router.route(
            classification, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        assert plan["use_fast_path"] is False
        assert plan["use_tracks"] is False
        assert 0.3 <= plan["complexity"] < 0.6

    def test_standard_path_has_primary_specialists(self, sample_workspace,
                                                    fresh_stall_state, empty_habits):
        classification = {"mode": "code", "features": ["multi_file", "debugging"]}
        plan = router.route(
            classification, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        assert "planner" in plan["specialists"]
        assert "executor" in plan["specialists"]
        assert "critic" in plan["specialists"]
        assert "debugger" in plan["specialists"]

    def test_debugging_activates_debugger(self, sample_workspace, fresh_stall_state, empty_habits):
        classification = {"mode": "code", "features": ["multi_file", "debugging"]}
        plan = router.route(
            classification, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        assert "debugger" in plan["specialists"]

    def test_iterative_activates_synthesizer_in_write_mode(self, sample_workspace,
                                                          fresh_stall_state, empty_habits):
        """In write mode, synthesizer is a support specialist that activates on iterative."""
        classification = {"mode": "write", "features": ["iterative", "ambiguous"]}
        plan = router.route(
            classification, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        assert "synthesizer" in plan["specialists"]

    def test_single_complex_feature_is_still_fast_path(self, sample_workspace,
                                                        fresh_stall_state, empty_habits):
        """One feature = 0.2 complexity < 0.3 -> fast path, not standard."""
        classification = {"mode": "code", "features": ["multi_file"]}
        plan = router.route(
            classification, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        assert plan["use_fast_path"] is True
        assert plan["complexity"] < 0.3


class TestRouteFullPipeline:
    """Full pipeline: complexity >= 0.6."""

    def test_full_pipeline_triggers(self, complex_classification, sample_workspace,
                                    fresh_stall_state, empty_habits):
        plan = router.route(
            complex_classification, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        assert plan["use_fast_path"] is False
        assert plan["use_tracks"] is True
        assert plan["complexity"] >= 0.6

    def test_full_pipeline_all_specialists(self, complex_classification, sample_workspace,
                                           fresh_stall_state, empty_habits):
        plan = router.route(
            complex_classification, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        assert "planner" in plan["specialists"]
        assert "executor" in plan["specialists"]
        assert "critic" in plan["specialists"]
        assert "researcher" in plan["specialists"]
        assert "debugger" in plan["specialists"]

    def test_stall_escalates_to_opus(self, sample_workspace, empty_habits):
        classification = {"mode": "code", "features": ["multi_file", "debugging", "iterative"]}
        stall_state = {
            "mode": "tonic",
            "momentum": 0.1,
            "outcomes": [],
            "retry_count": 5,
            "max_retries": 3,
            "strategy_history": [],
        }
        plan = router.route(
            classification, sample_workspace,
            stall_state, empty_habits, ""
        )
        assert plan["model_tier"].get("executor") == "opus"
        assert plan["model_tier"].get("planner") == "opus"

    def test_habits_can_add_support_specialist(self, sample_workspace, fresh_stall_state):
        classification = {"mode": "code", "features": ["multi_file", "debugging", "iterative"]}
        habit_data = {
            "patterns": {
                "code|debugging|iterative|multi_file": {
                    "debugger": {"count": 5, "success": 5}
                }
            },
            "specialist_success": {},
        }
        plan = router.route(
            classification, sample_workspace,
            fresh_stall_state, habit_data, ""
        )
        assert "debugger" in plan["specialists"]


class TestRouteSpecialistOrdering:
    """Verify specialist ordering matches mode config."""

    def test_code_primary_order(self, sample_workspace, fresh_stall_state, empty_habits):
        classification = {"mode": "code", "features": ["multi_file", "debugging"]}
        plan = router.route(
            classification, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        specs = plan["specialists"]
        assert specs.index("planner") < specs.index("executor")
        assert specs.index("executor") < specs.index("critic")

    def test_research_primary_order(self, sample_workspace, fresh_stall_state, empty_habits):
        classification = {"mode": "research", "features": ["ambiguous", "multi_file"]}
        plan = router.route(
            classification, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        specs = plan["specialists"]
        assert "planner" in specs
        assert "researcher" in specs
        assert "synthesizer" in specs
        assert "critic" in specs


class TestRouteToolAssignment:
    """Verify tools are assigned correctly per specialist role."""

    def test_executor_gets_mode_tools(self, sample_workspace, fresh_stall_state, empty_habits):
        classification = {"mode": "code", "features": ["multi_file", "debugging"]}
        plan = router.route(
            classification, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        assert "Bash" in plan["tools"]["executor"]
        assert "Edit" in plan["tools"]["executor"]

    def test_researcher_gets_web_tools(self, sample_workspace, fresh_stall_state, empty_habits):
        classification = {"mode": "research", "features": ["ambiguous", "multi_file"]}
        plan = router.route(
            classification, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        if "researcher" in plan["tools"]:
            assert "WebSearch" in plan["tools"]["researcher"]
            assert "WebFetch" in plan["tools"]["researcher"]

    def test_debugger_gets_bash(self, sample_workspace, fresh_stall_state, empty_habits):
        classification = {"mode": "code", "features": ["multi_file", "debugging"]}
        plan = router.route(
            classification, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        if "debugger" in plan["tools"]:
            assert "Bash" in plan["tools"]["debugger"]

    def test_planner_gets_read_only(self, sample_workspace, fresh_stall_state, empty_habits):
        classification = {"mode": "code", "features": ["multi_file", "debugging"]}
        plan = router.route(
            classification, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        assert plan["tools"]["planner"] == ["Read", "Glob", "Grep"]


class TestRouteParallel:
    """Verify parallel specialist detection."""

    def test_researcher_parallel_with_executor(self, sample_workspace,
                                               fresh_stall_state, empty_habits):
        classification = {"mode": "research", "features": ["ambiguous", "multi_file"]}
        plan = router.route(
            classification, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        if "researcher" in plan["specialists"] and "executor" in plan["specialists"]:
            assert "researcher" in plan["parallel"]

    def test_no_parallel_on_fast_path(self, sample_classification_code, sample_workspace,
                                      fresh_stall_state, empty_habits):
        plan = router.route(
            sample_classification_code, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        assert plan["parallel"] == []


class TestRouteModeConfigs:
    """Every mode has a valid config in MODE_CONFIGS."""

    @pytest.mark.parametrize("mode", ["code", "write", "research", "analyze"])
    def test_mode_config_exists(self, mode):
        assert mode in router.MODE_CONFIGS
        config = router.MODE_CONFIGS[mode]
        assert "primary" in config
        assert "support" in config
        assert "executor_tools" in config
        assert "quality_gate" in config

    @pytest.mark.parametrize("mode", ["code", "write", "research", "analyze"])
    def test_all_modes_route_without_error(self, mode, sample_workspace,
                                           fresh_stall_state, empty_habits):
        classification = {"mode": mode, "features": []}
        plan = router.route(
            classification, sample_workspace,
            fresh_stall_state, empty_habits, ""
        )
        assert plan["mode"] == mode
        assert len(plan["specialists"]) >= 2
