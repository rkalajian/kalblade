import { buttonClass } from '../ui/Button';
import { PartStack } from '../ui/Card';

const FEATURES = [
  ['Builds and spares', 'Make Beyblades from parts. Spare counts are worked out for you, and taking one apart keeps its parts.'],
  ['Most generations', 'Layouts from Plastic to Beyblade X are built in. Define your own for anything else.'],
  ['More than tops', 'Track stadiums, launchers, grips and other accessories alongside your Beyblades.'],
  ['Tournament decks', 'Build 3-on-3, counter battle and 5G decks from your Beyblades and see at once if they are legal under the WBO rules for Beyblade X, Burst, Metal Fight, Plastic and HMS.'],
  ['Value and cost', 'Record what you paid and what things are worth. See value by generation and your most valuable items, with a link to eBay’s sold listings.'],
  ['Shared collections', 'Give items an owner, then filter the lists and totals by person.'],
  ['Bought and lent', 'Note the date and place you bought something, and who has it on loan.'],
  ['Find things fast', 'Search names, parts and notes, filter by generation or owner, and sort by name or value. Add a pile of parts at once.'],
  ['Photos and exports', 'Add up to four photos per item. Download a CSV or a backup whenever you like.'],
];

const STEPS = [
  ['Create a private repository', 'On GitHub, make a new private repository and initialize it with a README.'],
  ['Sign in', 'Sign in here with the same GitHub account.'],
  ['Give access', 'Choose Add or remove repositories, install the app on that repository only, then reload the page.'],
  ['Start adding', 'Pick the repository from the list and add your first Beyblade.'],
];

/** What a signed-out visitor sees. */
export function Home() {
  return (
    <main className="flex flex-col gap-12 pt-8">
      <section className="grid items-center gap-8 md:grid-cols-2">
        <div>
          <h2 className="text-4xl font-bold">Know what is in your parts bin</h2>
          <p className="my-4 text-lg">
            Keep track of every Beyblade, part, stadium and accessory you own, what is built and what is spare.
          </p>
          <a className={buttonClass('primary')} href="/api/login">Sign in with GitHub</a>
        </div>
        <figure className="rounded-lg border border-line bg-panel p-5">
          <figcaption className="mb-3">
            <b className="font-display text-lg">DranSword 3-60F</b>
            <span className="block text-sm text-muted">Example: a build shown as its stack of parts</span>
          </figcaption>
          <PartStack
            rows={[
              { slot: 'Blade', detail: 'DranSword' },
              { slot: 'Ratchet', detail: '3-60' },
              { slot: 'Bit', detail: 'Flat' },
            ]}
          />
        </figure>
      </section>

      <section aria-labelledby="features">
        <h2 id="features" className="mb-4 text-2xl font-bold">What it does</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([title, text]) => (
            <li key={title} className="rounded-lg border border-line bg-panel p-4">
              <h3 className="text-lg font-bold">{title}</h3>
              <p className="mt-1 text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="your-data" className="border-l-4 border-steel pl-4">
        <h2 id="your-data" className="text-2xl font-bold">Your collection stays yours</h2>
        <p className="mt-2">
          There is no database here. Your collection is saved as a file in a private GitHub repository you choose,
          with one commit for each change, so its history is kept. Only private repositories can be used.
        </p>
      </section>

      <section aria-labelledby="start">
        <h2 id="start" className="mb-4 text-2xl font-bold">Get started</h2>
        <ol className="flex list-decimal flex-col gap-3 pl-6">
          {STEPS.map(([title, text]) => (
            <li key={title}>
              <b>{title}.</b> {text}
            </li>
          ))}
        </ol>
        <div className="mt-4">
          <a className="py-1 underline" href="/how-to/">Read the full guide</a>
        </div>
      </section>
    </main>
  );
}
