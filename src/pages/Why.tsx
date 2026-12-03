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
