# Fill-First Forms

**What comes after the wizard:** fill in what you can before asking anything.

**[Try the live demo](https://fill-first-forms.vercel.app)**. AI isn't turned on there, so you're seeing the
built-in rules and prewritten replies.

A concept demo of a long, rule-heavy HR request, using the US Family and Medical
Leave Act (FMLA) as the example. The pattern in four steps:

1. **Fill in** what a record or a description already says, and label the guesses.
2. **Ask** only what the person alone knows, one plain question at a time.
3. **Derive** eligibility checks, paperwork and dates by fixed rules.
4. **Defer** judgment calls to a person.

The parts aren't new. The demo is about combining them well.

It isn't affiliated with the U.S. Department of Labor or any employer, and it
isn't legal advice. Use made-up details.

## What it shows

- **Your words first.** The opening asks what is going on. Describe it, pick an example, or go straight to questions.
- **Questions already answered.** A sample employee record and a plain-language
  description fill in what they can. Those aren't asked again. Checking imported record answers is optional, at the start or the end: tick any that are wrong and revisit them one at a time.
- **One question at a time**, with a running "17 of 31 questions answered".
- **One box, two uses.** A typed reply answers the question on screen; anything else is read as a description that may fill several.
- **Guesses are labelled** and must be checked before sending. Some follow from other answers: a birth date offers a start date, and email contact offers email for letters. Weeks already used and flight crew status are suggested from the record, to accept or change. Questions that can’t matter aren’t asked.
- **A human reply.** News of a new baby or an adoption gets “Congratulations!” A sick parent gets “I’m sorry to hear that.” The lines are written ahead of time, and the optional assistant is asked to do the same.
- **One pane** holds the guided flow, with a Back button, while the form underneath fills in. **Skip to the form** at any point; both views edit the same answers.
- **Eligibility tests, forms and deadlines** worked out by fixed rules, each
  citing 29 CFR Part 825.
- **An HR view** where a person confirms and decides. The software never
  approves or denies leave.

Everything runs in the browser, except the optional assistant, which is one
server function.

The look is [shadcn/ui](https://ui.shadcn.com)'s default neutral theme (MIT),
applied through its color tokens in `src/index.css`.

## Accessibility

Built toward WCAG 2.2 AA. An axe-core scan of every page and the main states
reports no violations at desktop and 320px widths, and the guided flow was
checked by keyboard. Automated checks cover only part of WCAG, and it hasn't
been tested with a screen reader user yet.

## Run

```bash
pnpm install
pnpm dev       # local server
pnpm test      # rules, text reading, question counts
pnpm build     # static site in dist/
```

## The assistant (optional)

Without a key the demo uses built-in rules and sends nothing anywhere. To turn
the assistant on, add your own key:

```bash
cp .env.example .env.local   # then fill in one key
pnpm dev
```

Anthropic (`claude-haiku-5-5`) is the default; `AI_PROVIDER` can be `openai`,
`xai` or `local` (any OpenAI-compatible server). It reads descriptions, explains
questions and suggests answers. Suggestions are checked against the question
list, inferences are labelled for the person to confirm, and fixed rules still
do all eligibility work.

**What gets sent:** messages the page can't read as a simple answer, plus the
leave answers so far. Names and contact answers are withheld, but anything typed
in a message goes with it, and that can include health details.

**Hosting it:** deploy to Vercel and set the key as an environment variable.
Before sharing the link, set a spending limit with your provider and add a
firewall rate limit; the limit in `server/assist.ts` is per server instance only.

## License

[MIT](LICENSE)

## Where things live

| File | What's in it |
| --- | --- |
| `src/lib/questions.ts` | Every question, its options, when it applies, and the rule behind it |
| `src/lib/rules.ts` | Eligibility tests, forms, deadlines, items left to a person |
| `src/lib/extract.ts` | Reads a description with ordinary pattern rules |
| `src/lib/reply.ts` | Reads a typed reply as an answer to the current question |
| `server/assist.ts` | The one place a model is called, with its prompt and limits |
| `src/lib/assist.ts` | What may be shared with the model, and which suggestions may land |
| `src/lib/explain.ts` | Each question put another way |
| `src/lib/intake.ts` | Answers, where each came from, progress, the next question |
| `src/components/` | The one-at-a-time view, the form, the outcome panel |
| `src/pages/` | Request, HR review, How it works, Why does this exist? |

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
