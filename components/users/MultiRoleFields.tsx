"use client";

import { useState } from "react";

const roleOptions = [
  { value: "admin", tr: "Yönetici", de: "Administrator" },
  { value: "finance", tr: "Kasa Sorumlusu", de: "Finanzverantwortlicher" },
  { value: "teacher", tr: "Öğretmen", de: "Lehrkraft" },
  { value: "guardian", tr: "Veli", de: "Elternteil" },
  { value: "student", tr: "Öğrenci", de: "Schüler/in" },
] as const;

type Role = (typeof roleOptions)[number]["value"];

type Props = { defaultRoles: Role[]; defaultPrimary: Role; isGerman: boolean };

export default function MultiRoleFields({ defaultRoles, defaultPrimary, isGerman }: Props) {
  const [roles, setRoles] = useState<Role[]>(defaultRoles);
  const [primary, setPrimary] = useState<Role>(defaultPrimary);
  function toggle(role: Role, checked: boolean) {
    const next = checked ? [...roles, role] : roles.filter((r) => r !== role);
    setRoles(next);
    if (!next.includes(primary)) setPrimary(next[0] ?? "teacher");
  }
  return (
    <fieldset className="md:col-span-2 rounded-2xl border border-violet-200 bg-violet-50/50 p-5">
      <legend className="px-2 text-sm font-bold text-violet-900">
        {isGerman ? "Zugewiesene Rollen" : "Atanan Roller"}
      </legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {roleOptions.map((item) => (
          <label key={item.value} className="flex items-center gap-3 rounded-xl bg-white p-3 text-sm font-semibold text-slate-800">
            <input type="checkbox" name="roles" value={item.value}
              checked={roles.includes(item.value)}
              onChange={(e) => toggle(item.value, e.target.checked)}
              className="h-4 w-4 accent-violet-600" />
            {isGerman ? item.de : item.tr}
          </label>
        ))}
      </div>
      <label htmlFor="primaryRole" className="mt-5 mb-2 block text-sm font-bold text-slate-700">
        {isGerman ? "Hauptrolle" : "Ana Rol"}
      </label>
      <select id="primaryRole" name="role" value={primary} required
        onChange={(e) => setPrimary(e.target.value as Role)}
        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3">
        {roleOptions.filter((item) => roles.includes(item.value)).map((item) =>
          <option key={item.value} value={item.value}>{isGerman ? item.de : item.tr}</option>
        )}
      </select>
      {roles.length === 0 && <p className="mt-2 text-sm text-red-700">
        {isGerman ? "Mindestens eine Rolle wählen." : "En az bir rol seçilmelidir."}
      </p>}
      <p className="mt-3 text-xs text-slate-500">
        {isGerman ? "Für Lehrkraft und Elternteil muss die jeweilige Verknüpfung unten angegeben werden." : "Öğretmen, Veli ve Öğrenci rolleri için ilgili profil bağlantısı zorunludur."}
      </p>
    </fieldset>
  );
}
