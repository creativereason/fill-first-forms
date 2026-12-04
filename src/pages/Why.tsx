const COMPARE = [
  ["Starting point", "Blank at step one", "Partly answered"],
  ["Path", "Set steps, perhaps with some branches", "Only the questions still open and relevant"],
  ["Your own words", "Pick from its fields", "Describe your situation and it fills what it can"],
  ["Moving around", "Next and Back", "One question at a time, or jump into the full form"],
  ["Confusing questions", "Help text, if any", "Ask what a question means"],
  ["Trust", "Prefilled answers are easy to miss", "Sources are shown and guesses must be checked"],
];

export function Why() {
  return (
    <article className="max-w-2xl pt-12 leading-relaxed">
      <p className="eyebrow">The background</p>
      <h1 className="title mt-3">Why does this exist?</h1>

      <p className="mt-4">Over my career, people have asked me to fix overcomplicated forms far too often.</p>
      <p className="text-muted-foreground mt-4">It tends to look the same. Someone needs time off to care for a parent, and the form wants them to know which certification applies before they’ve said a word about their mom. It asks for a hire date the company already has. Later, HR emails them about whatever they missed.</p>

      <h2 className="mt-10 text-2xl font-semibold">What’s different now</h2>
      <p className="text-muted-foreground mt-3">AI lets me build a carefully designed experience much faster and with less code. It doesn’t have to be a chatbot. You can run this whole demo with AI turned off.</p>
      <p className="text-muted-foreground mt-4">I want to show people a better way to do this, drawn from my work over the last few years.</p>

      <h2 className="mt-10 text-2xl font-semibold">Beyond the wizard</h2>
      <p className="text-muted-foreground mt-3">Wizards break a long form into steps. I still find them a pain, because you click through every screen even when the answer is obvious. <strong className="text-foreground font-medium">Fill-First Forms</strong> is my more advanced version. It fills in what it can before it asks you anything.</p>
      <p className="text-muted-foreground mt-4">I didn’t invent the parts. Tax software has been interviewing people for years, and GOV.UK has long recommended putting one thing on each page. Good wizards already prefill. What interests me is how these work together.</p>
      <table className="mt-5 w-full table-fixed border-collapse text-left text-[13px] sm:text-sm">
        <thead>
          <tr className="border-border border-b">
            <th scope="col" className="w-[28%] py-2 pr-3"><span className="sr-only">Compared on</span></th>
            <th scope="col" className="text-muted-foreground py-2 pr-3 align-bottom font-medium">Typical wizard</th>
            <th scope="col" className="py-2 align-bottom font-semibold">Fill-First</th>
          </tr>
        </thead>
        <tbody>
          {COMPARE.map(([name, wizard, fill]) => (
            <tr key={name} className="border-border border-b align-top">
              <th scope="row" className="py-2.5 pr-3 font-medium">{name}</th>
              <td className="text-muted-foreground py-2.5 pr-3">{wizard}</td>
              <td className="py-2.5">{fill}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="mt-10 text-2xl font-semibold">What to try</h2>
      <p className="text-muted-foreground mt-3">Pick the example about a mom’s surgery. The sample employee record has already answered ten questions, and that one sentence answers several more. I mark every guess so you can check it. If you’d rather see the whole form, scroll down and your answers will be there.</p>
      <p className="text-muted-foreground mt-4">AI can read what you type and explain a question. When you want to chat, it has the context to answer in a way that fits. It never decides who qualifies. Fixed rules run the eligibility tests, and a person in HR makes the call.</p>

      <h2 className="mt-10 text-2xl font-semibold">Why family and medical leave</h2>
      <p className="text-muted-foreground mt-3">The rules are public and they’re complicated. Which paperwork you need depends on why you’re taking leave, and many people have to sort that out during a very hard week.</p>

      <p className="mt-10 flex flex-wrap gap-3">
        <a className="btn-primary" href="#/">Try the request</a>
        <a className="btn-ghost" href="#/how">See how it works</a>
      </p>
    </article>
  );
}
