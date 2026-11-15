<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Explicit guest entry creates an anonymous auth session and uses existing profile setup and owner-scoped game RPCs. Why: account-free play must not expose private case truth or other players' records.
- Game authority lives in Postgres RPCs (start_case, ask_question, flag_statement, save_progress, submit_report, get_leaderboard); client tables are SELECT-only. Why: lie flags, clue truths and scoring keywords must never reach the browser.
- Public case text (questions, sentences with ids like `p2-2`) lives in `src/data/case*.ts`; secret data (lies, clues, keywords, endings) lives in private `case_*` tables keyed by the same ids. Why: keep ids in sync when editing content.
- Result cards use html2canvas-pro, not html2canvas. Why: the theme uses oklch colors, which html2canvas cannot parse.
- Suspect statement panels derive corrections from the current RPC-returned clues through statementEntries. Why: main records and selected-suspect panels must update together without exposing secret data.
- Evidence boards derive from discovered RPC clues; AI reviews use an authenticated streaming route that reloads selected clues as the caller and never reads case secrets. Why: notes remain hypotheses and the assistant cannot bypass discovery or scoring.
- Gateway provider denials persist in a service-role-only circuit breaker; clear it only after access restoration. Why: reloads must not replay a terminal denied request.
- Fixed culprit identity is private in case_answers and enforced by submit_report, including wrong-culprit rejection. Why: client selection must not define the case truth.
- Reversible answer exclusions are personal browser-local marks, separate from RPC lie flags. Why: revising a hypothesis must not change official scoring or discovered evidence.
- All case-specific screens, question voices and result voices resolve the shared case catalog; private solutions remain RPC-only. Why: adding a case must not leak answers or render another case's records.
- Case availability is checked in start_case and mirrored by the catalog helper; every configured case is available without prior grades. Why: direct starts must match the case list.
- Case #0 is a separate, unscored local training script, never a member of the scored case catalog or RPC progression. Why: practice must not reveal private solutions or alter real case records.
- AnswerBlock makes each answer one selectable unit keyed by question id; flag_answer resolves the lie statement server-side. Why: the browser never learns which sentence is the lie.
- Difficulty modes are gone and start_case ignores p_difficulty. Why: all cases use the same fixed question budget.
- Interrogation answers play pre-recorded files from public/voice/{caseId}/{questionId}.mp3 (regenerate with scripts/gen-voices.py after editing answer text); /api/voice is only the fallback and result-line path. Why: live TTS added seconds of delay.
- Public translations preserve all case/suspect/question/sentence IDs; private translations are server-only and released only for the caller's RPC-returned discovered clues or completed result. Why: language selection must not reveal undiscovered facts.
- English recordings are immutable asset pointers indexed by case/question and language; regenerate with scripts/gen-english-voices.py after editing English answers. Why: language changes must use cached native-language recordings without delaying displayed answers.
- English report keywords remain grouped synonyms in private case_answers; the scoring function normalizes both languages identically. Why: translated reports must retain the same scores and gates.
