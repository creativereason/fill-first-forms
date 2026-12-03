# Leave Request Wizard

A concept demo of a long, rule-heavy HR request that is asked one plain question
at a time, using the US Family and Medical Leave Act (FMLA) as the example.

It isn't affiliated with the U.S. Department of Labor or any employer, and it
isn't legal advice. Use made-up details.

## What it shows

- **Questions already answered.** A sample employee record and a plain-language
  description fill in what they can. Those aren't asked again. Imported record answers can be accepted in one step, or ticked and revisited one at a time.
- **One question at a time**, with a running "17 of 32 questions answered".
- **One box, two uses.** A typed reply answers the question on screen; anything else is read as a description that may fill several.
- **Guesses are labelled** and must be checked before sending.
- **One pane** holds the guided flow, with a Back button, while the form underneath fills in. **Skip to the form** at any point; both views edit the same answers.
- **Eligibility tests, forms and deadlines** worked out by fixed rules, each
  citing 29 CFR Part 825.
- **An HR view** where a person confirms and decides. The wizard never approves
  or denies leave.

No language model and no server: everything runs in the browser.

The look is [shadcn/ui](https://ui.shadcn.com)'s default neutral theme (MIT),
applied through its color tokens in `src/index.css`.

## Run

```bash
pnpm install
pnpm dev       # local server
pnpm test      # rules, text reading, question counts
pnpm build     # static site in dist/
```

## Where things live

| File | What's in it |
| --- | --- |
| `src/lib/questions.ts` | Every question, its options, when it applies, and the rule behind it |
| `src/lib/rules.ts` | Eligibility tests, forms, deadlines, items left to a person |
| `src/lib/extract.ts` | Reads a description with ordinary pattern rules |
| `src/lib/reply.ts` | Reads a typed reply as an answer to the current question |
| `src/lib/intake.ts` | Answers, where each came from, progress, the next question |
| `src/components/` | The one-at-a-time view, the form, the outcome panel |
| `src/pages/` | Request, HR review, How it works |

## Limits

- Text reading is pattern matching. It misses unusual phrasing.
- State leave laws are only raised as something to check.
- Airline flight crew rules are handed to HR, not calculated.
- Business-day deadlines skip weekends but not holidays.
- Leave already used is self-reported; the employer's 12-month method isn't modelled.
- Nothing is saved. The draft and the HR queue live in memory and clear on reload.

## Sources

- [DOL FMLA forms](https://www.dol.gov/agencies/whd/fmla/forms)
- [DOL Fact Sheet #28](https://www.dol.gov/agencies/whd/fact-sheets/28-fmla)
- [29 CFR Part 825](https://www.law.cornell.edu/cfr/text/29/part-825) (Cornell LII copy)

Checked December 2026. Confirm against current official text before relying on any rule.
