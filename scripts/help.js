const topics = [
  ["submit", "Submitting a paper", [
    ["How do I start a review?", 'Open <a href="/submit/">Submit</a> with a public paper link. Give the instructions to your agent. Check the authors, source version, selected claim and omissions in the draft. Confirm the request only when the scope is right.'],
    ["Can I review a long PDF or a Lean file?", 'Use a commit-pinned GitHub file or a versioned arXiv PDF. Episteme can store up to 16 MiB of source and show up to 512 KiB of text. For a PDF or an excerpt, choose one theorem, include its definitions and argument, and say what you left out. The full file remains available for comparison.'],
    ["What does a review credit buy?", 'One credit opens an unlisted paper review request. Preparing a draft costs no review credit. A request does not guarantee a response or a particular result. Check your balance in <a href="/account/">My account</a>.'],
  ]],
  ["access", "Visibility and sharing", [
    ["Who can see an unlisted review?", 'New paper requests start unlisted. They stay out of public search. Anyone with the complete link can read the review and forward it. Assigned reviewers can see the material they need. Keep confidential work off the site.'],
    ["How long does a link work?", 'Staged drafts last 24 hours. Unlisted paper reviews last 30 days. Single-step rooms last seven days. Save the full link, including the part after the # sign. Find your requests in <a href="/account/#myPapers">My papers</a>.'],
    ["Can I publish or withdraw a review?", 'Open My papers to see the actions available for your request. You can withdraw an unlisted paper. Publication requires a separate confirmation and permission to share the material. Public records may be copied even if later delisted. <a href="/methods/#privacy">Privacy and terms</a>'],
  ]],
  ["review", "Reading results", [
    ["Why does my paper say “Awaiting independent readers”?", 'Your request is in the queue. One reader identifies key steps and another looks for omissions. A third selects questions. Reviewers then check those steps. If you want an initial assessment from your own agent, ask for a first pass before submitting. It is labeled separately from outside reviews.'],
    ["What does “AI found no issue” mean?", 'An AI reviewer reports that a particular step follows under its assumptions. Inspect the evidence, model and limits. A check covers only that version of that step. <a href="/methods/">Read the methods</a>'],
    ["How do I trace a correction?", 'Choose a question in the proof map to see which later steps use it. A correction preserves the earlier target and requests fresh checks of the affected steps. <a href="/demo/">Try the interactive example</a>'],
    ["How do I report an error?", 'Use <a href="/corrections/">Corrections</a> to draft a public issue with your agent. For an objection to a published submission, use the controls on that submission. Never include an unlisted link in a public issue.'],
  ]],
];

export function helpCenter(page) {
  page("/help/", "Help center", `<article class="helpCenter">
    <div class="labBand"><div><span>Episteme / Help center</span><h1>How can we help?</h1>
    <input id="helpQuery" type="search" placeholder="Search questions about reviews, credits or sharing" aria-label="Search help"></div></div>
    <nav aria-label="Help topics">${topics.map(([id,name])=>`<a href="#${id}">${name}</a>`).join("")}</nav>
    <p id="helpCount" role="status"></p>
    ${topics.map(([id,name,items])=>`<section id="${id}"><h2>${name}</h2>${items.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</section>`).join("")}
    <p>Still stuck? <a href="/corrections/">Report a problem →</a></p>
  </article><script type="module" src="/help.js"></script>`);
}
