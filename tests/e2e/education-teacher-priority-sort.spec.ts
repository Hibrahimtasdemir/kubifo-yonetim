import { expect, test } from "@playwright/test";
import {
  sortTeacherPriorityItems,
  type TeacherPriorityItem,
} from "../../lib/dashboard/teacher-priority-sort";

function item(
  id: string,
  severity: TeacherPriorityItem["severity"],
  count: number,
  kind: TeacherPriorityItem["kind"] = "assessment",
): TeacherPriorityItem {
  return { id, severity, count, kind };
}

test.describe("EDU-3B1 - Priorisierung der Lehrkraft-Aufgaben", () => {
  test("E3B-01 - Kritische Aufgaben zuerst", () => {
    const result = sortTeacherPriorityItems([
      item("info", "info", 9),
      item("danger", "danger", 1),
      item("warning", "warning", 4),
    ]);

    expect(result.map((entry) => entry.id)).toEqual([
      "danger",
      "warning",
      "info",
    ]);
  });

  test("E3B-02 - Hoehere Anzahl bei gleicher Prioritaet zuerst", () => {
    const result = sortTeacherPriorityItems([
      item("small", "warning", 2),
      item("large", "warning", 8),
      item("medium", "warning", 4),
    ]);

    expect(result.map((entry) => entry.id)).toEqual([
      "large",
      "medium",
      "small",
    ]);
  });

  test("E3B-03 - Aufgabentyp entscheidet bei Gleichstand", () => {
    const result = sortTeacherPriorityItems([
      item("notice", "warning", 2, "announcement"),
      item("attendance", "warning", 2, "attendance"),
      item("quran", "warning", 2, "quran"),
    ]);

    expect(result.map((entry) => entry.id)).toEqual([
      "attendance",
      "quran",
      "notice",
    ]);
  });

  test("E3B-04 - Deterministische Reihenfolge nach ID", () => {
    const result = sortTeacherPriorityItems([
      item("z", "info", 1),
      item("a", "info", 1),
      item("m", "info", 1),
    ]);

    expect(result.map((entry) => entry.id)).toEqual([
      "a",
      "m",
      "z",
    ]);
  });

  test("E3B-05 - Eingabeliste bleibt unveraendert", () => {
    const items = [
      item("info", "info", 2),
      item("danger", "danger", 1),
    ];

    const originalOrder = items.map((entry) => entry.id);
    const result = sortTeacherPriorityItems(items);

    expect(items.map((entry) => entry.id)).toEqual(originalOrder);
    expect(result).not.toBe(items);
    expect(result[0].id).toBe("danger");
  });

  test("E3B-06 - Leere Liste bleibt leer", () => {
    expect(sortTeacherPriorityItems([])).toEqual([]);
  });
});
