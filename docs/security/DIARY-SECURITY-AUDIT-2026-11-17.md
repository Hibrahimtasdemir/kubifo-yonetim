# Sicherheitsprüfbericht – Lerntagebuch (KuBiFO)

**Stand:** 17.11.2026  
**Projekt:** KuBiFO – Vereinsverwaltung  
**Umgebung:** Lokale Next.js-Anwendung (`http://localhost:3000`) mit Supabase-Staging-Datenbank  
**Branch:** `test/diary-security-audit`  
**Referenz-Commit:** `912c67e`  
**Prüfstatus:** Durchgeführte Prüfungen bestanden; Freigabe der Gesamtanwendung nicht Gegenstand dieses Berichts.

## 1. Ziel und Umfang

Geprüft wurden ausgewählte Zugriffs- und Berechtigungskontrollen des Lerntagebuchs, insbesondere rollenbasierte Zugriffe, die Isolation fremder Schülerdaten sowie die serverseitige Ablehnung unberechtigter Freigabe- und Bewertungsaktionen (IDOR/Broken Access Control).

Die Prüfsuite enthält getrennte Tests für nicht angemeldete Benutzer, Rollen- und Fremdzugriffe sowie zwei explizit aktivierbare zustandsabhängige Server-Action-IDOR-Tests. Die automatisierten Tests ersetzen keine vollständige Sicherheitsprüfung aller Anwendungsbereiche.

## 2. Verifizierte Ergebnisse

| Prüfbereich | Ergebnis | Nachweis / Bemerkung |
| --- | --- | --- |
| TypeScript-Prüfung (`npx tsc --noEmit`) | PASS | Ohne Fehlermeldung abgeschlossen. |
| ESLint (`npm run lint`) | PASS | Ohne Fehlermeldung abgeschlossen. |
| Build (`npm run build`) | PASS (gemeldet) | Im aktuellen Arbeitsablauf vom ausführenden Tester als erfolgreich bestätigt; kein detailliertes Build-Protokoll im Bericht. |
| Rollenprüfung (`npm run security:role-audit`) | PASS (gemeldet) | Vom ausführenden Tester als erfolgreich bestätigt; Anzahl der Checks hier nicht neu verifiziert. |
| Unauthentifizierte und rollenbezogene Zugriffe | PASS (frühere Testläufe) | Separat ausgeführte Security-Regressionsprüfungen; nicht als vollständiger aktueller Gesamtlauf ausgeben. |
| Guardian Server Action: Fremdfreigabe | PASS | Fremde Eltern-Sitzung erhielt die erwartete fachliche Ablehnung. |
| Teacher Server Action: Fremdbewertung | PASS | Fremde Lehrer-Sitzung erhielt die erwartete fachliche Ablehnung. |
| Datenintegrität der IDOR-Test-Fixtures | PASS | Nach den Testläufen durch lesende Staging-SQL-Abfrage geprüft. |
| Ausschluss zustandsabhängiger IDOR-Tests aus dem Standardlauf | PASS | Bei `E2E_RUN_DIARY_IDOR=0` keine Treffer für die beiden Action-IDOR-Spezifikationen in der Testauflistung. |
| Git-Änderungsprüfung | PASS | Letzter Commit: `git show --format= --check HEAD` ohne Befund. |

**Wichtig:** Die beiden Action-IDOR-Tests wurden zuletzt einzeln erfolgreich ausgeführt; es liegt kein Nachweis vor, dass beide nach den letzten Formatierungsänderungen nochmals gemeinsam ausgeführt wurden. Die Formatierungsänderung betraf kein Testverhalten.

## 3. IDOR-Testverfahren

1. Anmeldung mit dem berechtigten Testkonto.
2. Identifikation der passenden synthetischen Wochen-Fixture in der Benutzeroberfläche.
3. Abfangen der echten Next.js-Server-Action-Anfrage vor der Übertragung; der berechtigte Aufruf wird blockiert.
4. Anmeldung mit einem fremden Konto in einem unabhängigen Browser-Kontext.
5. Übermittlung der abgefangenen Action-Daten ausschließlich mit der fremden Sitzung.
6. Prüfung der konkreten serverseitigen Ablehnung statt Bewertung anhand eines beliebigen HTTP-Fehlers.
7. Anschließende Prüfung der Datenbank auf unveränderten Status und unveränderte Anzahl an Ereignissen.

Die erfolgreiche Ablehnung belegt die getesteten konkreten Berechtigungsfälle, nicht sämtliche denkbaren Varianten einer IDOR-Schwachstelle.

## 4. Synthetische Test-Fixtures (Staging)

| Fixture | Woche | Datensatz-ID | Erwarteter und bestätigter Zustand | Ereignisse |
| --- | ---: | --- | --- | ---: |
| Guardian-IDOR | 4 | `f08bbe00-194b-4f03-ac57-bde134c1a719` | `submitted`; `parent_approved_at = NULL`; `teacher_reviewed_at = NULL` | 3 |
| Teacher-IDOR | 5 | `ba315f39-0c04-4f65-a325-1aa4bd4ad831` | `parent_approved`; `teacher_reviewed_at = NULL` | 4 |

**Synthetischer Schüler:** `d283ca0a-95e2-49a8-b2fc-b2928a61e856`  
**Schuljahr:** `a7b2de69-ab44-4e6c-a6aa-50d78a6f18d6`

Die Werte wurden nach den IDOR-Läufen über eine ausschließlich lesende SQL-Abfrage in Supabase-Staging bestätigt. Die Fixtures dürfen durch reguläre Freigabe/Bewertung nicht unbeabsichtigt in einen anderen Status überführt werden. Vor erneuter Ausführung sind ihre Voraussetzungen zu kontrollieren.

## 5. Technische Umsetzung und Regression

- Die beiden zustandsabhängigen Action-IDOR-Spezifikationen werden im Playwright-Standardlauf ausgeschlossen und nur bei bewusster Aktivierung (`E2E_RUN_DIARY_IDOR=1`) berücksichtigt.
- Die Action-IDOR-Tests verwenden synthetische, festgelegte Wochen-Datensätze sowie separate berechtigte und fremde Anmeldesitzungen.
- Die bisherige Guardian-Prüfung für die Isolation fremder Schüler (`diary-guardian-idor.security.spec.ts`) bleibt eigenständig erhalten und wird nicht durch einen zweiten Action-IDOR-Test ersetzt.
- Lokale Sicherungsdateien, Archive, ein experimenteller Action-Interception-Test und die bestehende Datei `docs/project-status/CURRENT-STATUS.md` sind nicht Bestandteil des vorgesehenen Pull Requests.

## 6. Grenzen und Restrisiken

- Die vorhandenen Fixtures sind festgelegte Staging-Datensätze. Eine vollständig automatisierte Erstellung, Bereinigung und Wiederherstellung dieser Datensätze ist noch nicht implementiert.
- Die Prüfung gegen den korrekten Schüler, das korrekte Schuljahr und alle Datenbank-Vorbedingungen sollte langfristig vor dem Action-Aufruf durch ein dediziertes, nur lesendes Fixture-Preflight-Verfahren ergänzt werden. UI-Prüfungen und festgelegte IDs alleine stellen keine vollständige Datenbank-Vorprüfung dar.
- Die Server-Action-Tests sind bewusst nicht Teil der regulären CI-Regression; ihre erneute Ausführung erfordert aktiv konfigurierte Zugangsdaten und passende Staging-Fixtures.
- Weitergehende Risiken (z. B. vollständige Mandantentrennung, alle RPC-/RLS-Pfade, Konkurrenzsituationen, weitere Rollen und Produktionskonfigurationen) werden durch diese Prüfergebnisse nicht abschließend bewertet.

## 7. Empfehlung und Abschluss

Die nachgewiesenen Guardian- und Teacher-IDOR-Szenarien wurden serverseitig abgewiesen. Die anschließend überprüften Staging-Fixtures blieben unverändert. Die dokumentierte Testabdeckung kann nach abschließender PR-Durchsicht in den Entwicklungszweig übernommen werden.

**Vor dem Merge:** Pull-Request-Diff und Checks prüfen, Berichtsdatei separat committen, den untracked lokalen Bestand nicht versehentlich hinzufügen und keinen produktiven Datensatz für IDOR-Tests verwenden.

**Späterer Ausbau:** Gemeinsamer, lesender Fixture-Preflight und automatisierte synthetische Fixture-Provisionierung in einer isolierten Testumgebung.
