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

      <p className="mt-4">I’ve been asked to solve the problem of overcomplicated forms far too often in my career.</p>
      <p className="text-muted-foreground mt-4">The pattern is familiar. A process has rules, exceptions and deadlines, and all of them end up on one long form. The person filling it in has to work out which parts apply to them, translate their situation into official language, and retype things the organization already knows. Whoever receives it then chases what’s missing.</p>

      <h2 className="mt-10 text-2xl font-semibold">What’s different now</h2>
      <p className="text-muted-foreground mt-3">With AI, we can create a crafted experience faster, without as much coding. That doesn’t have to mean a chat experience. The point is a flow designed around the person: what to ask, in what order, in what words, and what never to ask at all.</p>
      <p className="text-muted-foreground mt-4">I wanted to show the world a better way to do this, based on my work over the last few years.</p>

      <h2 className="mt-10 text-2xl font-semibold">Beyond the wizard</h2>
      <p className="text-muted-foreground mt-3">Wizards help by breaking a long form into steps, but even they are too much of a pain: you still walk through every step. I call the more advanced version <strong className="text-foreground font-medium">Fill-First Forms</strong>: fill in what you can before asking anything.</p>
      <p className="text-muted-foreground mt-4">I didn’t invent the parts. Interview-style tax software, one question per page and prefilled answers have all been around, and good wizards already do some of this. This is about combining them well.</p>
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

      <h2 className="mt-10 text-2xl font-semibold">What to look for</h2>
      <ul className="text-muted-foreground mt-3 list-disc space-y-2 pl-5">
        <li><strong className="text-foreground font-medium">It starts partly done.</strong> Answers already on record are filled in, and you can check or change them.</li>
        <li><strong className="text-foreground font-medium">It asks one plain question at a time.</strong> Only the ones that apply to your situation show up.</li>
        <li><strong className="text-foreground font-medium">The form is still there.</strong> Skip to it whenever you like. Both share the same answers.</li>
        <li><strong className="text-foreground font-medium">Rules and people make the decisions.</strong> AI can help read and explain, but it never decides who qualifies.</li>
      </ul>

      <h2 className="mt-10 text-2xl font-semibold">Why family and medical leave</h2>
      <p className="text-muted-foreground mt-3">It’s a public, real-world example with eligibility tests, branching paperwork and deadlines, usually filled in at a stressful moment. The rules may change over time, but the problem of asking people to navigate them stays the same.</p>

      <p className="mt-10 flex flex-wrap gap-3">
        <a className="btn-primary" href="#/">Try the request</a>
        <a className="btn-ghost" href="#/how">See how it works</a>
      </p>
    </article>
  );
}
