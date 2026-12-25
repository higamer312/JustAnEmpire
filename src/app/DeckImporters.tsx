import { CircleAlert, ExternalLink, FileUp, ShieldCheck } from 'lucide-react'
import { useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'

import { Button } from '../components/Button'
import { TextArea, TextInput } from '../components/TextField'
import { fetchAnkiDeck, fetchAnkiDecks, parseKnowtPdf } from '../lib/flashcardClients'
import { buildDeck, MAX_IMPORT_CARDS, parseFlashcardText, type CardPair, type Deck } from '../lib/flashcards'
import { openUrl } from '../lib/platform'

function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="mt-3 flex items-start gap-2 rounded-[12px] border border-orange/40 bg-orange/10 px-3 py-2.5 text-[12.5px] leading-snug text-[#FFB06A]"
    >
      <CircleAlert size={15} className="mt-0.5 shrink-0" aria-hidden />
      <span className="min-w-0">{children}</span>
    </p>
  )
}

function HelpCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-[16px] border border-line bg-charcoal/40 px-4 py-3.5">
      <div className="flex items-start gap-2.5">
        <ShieldCheck size={17} className="mt-0.5 shrink-0 text-gold" aria-hidden />
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold text-ivory">{title}</h3>
          {children}
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Anki: AnkiConnect on this computer
// ---------------------------------------------------------------------------

export function AnkiImporter({
  initialUrl,
  importedDeckNames,
  onRememberUrl,
  onImport,
}: {
  initialUrl: string
  importedDeckNames: string[]
  onRememberUrl: (url: string) => void
  onImport: (deck: Deck) => void
}) {
  const [url, setUrl] = useState(initialUrl || 'http://127.0.0.1:8765')
  const [found, setFound] = useState<{ baseUrl: string; decks: string[] } | null>(null)
  const [selected, setSelected] = useState('')
  const [finding, setFinding] = useState(false)
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const findDecks = async () => {
    if (finding || importing) return
    setError(null)
    setFinding(true)
    try {
      const result = await fetchAnkiDecks(url)
      setFound(result)
      setUrl(result.baseUrl)
      setSelected((previous) => (result.decks.includes(previous) ? previous : (result.decks[0] ?? '')))
      onRememberUrl(result.baseUrl)
      if (result.decks.length === 0) {
        setError('Anki answered, but it has no decks yet. Add a deck in Anki, then find decks again.')
      }
    } catch (err) {
      setFound(null)
      setError(err instanceof Error ? err.message : 'Could not reach AnkiConnect.')
    } finally {
      setFinding(false)
    }
  }

  const importDeck = async () => {
    if (!found || !selected || importing) return
    setError(null)
    setImporting(true)
    try {
      const deck = await fetchAnkiDeck(found.baseUrl, selected)
      onImport(deck)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not import that Anki deck.')
    } finally {
      setImporting(false)
    }
  }

  const alreadyImported = found !== null && selected !== '' && importedDeckNames.includes(selected)

  return (
    <div>
      <HelpCard title="Import from desktop Anki">
        <p className="mt-1 text-[12.5px] leading-relaxed text-ash">
          JustAnEmpire reads decks from the{' '}
          <button
            type="button"
            onClick={() => void openUrl('https://ankiweb.net/shared/info/2055492159')}
            className="inline-flex items-center gap-1 font-semibold text-gold underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            AnkiConnect add-on (2055492159) <ExternalLink size={12} aria-hidden />
          </button>
          . Install it in Anki, keep desktop Anki open, then find your decks here.
        </p>
      </HelpCard>

      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault()
          void findDecks()
        }}
      >
        <label htmlFor="anki-connect-url" className="mb-1.5 block text-[12.5px] font-semibold text-ash">
          AnkiConnect address
        </label>
        <TextInput
          id="anki-connect-url"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value)
            if (found && e.target.value.trim() !== found.baseUrl) setFound(null)
            if (error) setError(null)
          }}
          placeholder="http://127.0.0.1:8765"
          autoComplete="off"
          spellCheck={false}
          disabled={finding || importing}
          invalid={Boolean(error) && !found}
        />
        <p className="mt-1.5 text-[12px] leading-relaxed text-faint">
          Default: <span className="font-semibold text-ash">http://127.0.0.1:8765</span>. Local only; cards are read on this computer.
        </p>
        <Button type="submit" variant="secondary" className="mt-3 w-full" loading={finding}>
          <FileUp size={15} aria-hidden /> {found ? 'Find decks again' : 'Find decks'}
        </Button>
      </form>

      {error && <ErrorNote>{error}</ErrorNote>}

      {found && found.decks.length > 0 && (
        <div className="mt-4 rounded-[16px] border border-gold/25 bg-gold/[0.06] p-4">
          <p className="flex items-center gap-2 text-[12.5px] font-semibold text-gold">
            <span className="size-1.5 rounded-full bg-gold" aria-hidden />
            Connected · {found.decks.length} {found.decks.length === 1 ? 'deck' : 'decks'} found
          </p>
          <label htmlFor="anki-deck" className="mt-3 mb-1.5 block text-[12.5px] font-semibold text-ash">
            Deck to import
          </label>
          <select
            id="anki-deck"
            value={selected}
            onChange={(e) => {
              setSelected(e.target.value)
              if (error) setError(null)
            }}
            disabled={importing}
            className="h-11 w-full rounded-[12px] border border-line-strong bg-charcoal/70 px-3.5 text-[15px] text-ivory outline-none transition-[border-color,box-shadow] focus:border-gold/70 focus:shadow-[0_0_0_3px_rgb(254_198_58/0.14)] disabled:opacity-50"
          >
            {found.decks.map((name) => (
              <option key={name} value={name}>
                {name}
                {importedDeckNames.includes(name) ? ' · already imported' : ''}
              </option>
            ))}
          </select>
          <Button
            variant="primary"
            className="mt-3 w-full"
            loading={importing}
            disabled={!selected}
            onClick={() => void importDeck()}
          >
            {alreadyImported ? 'Update deck' : 'Import deck'}
          </Button>
          <p className="mt-2 text-[12px] leading-relaxed text-ash">
            Subdecks are included. Updating an imported deck replaces its cards and keeps review progress. Limit:{' '}
            {MAX_IMPORT_CARDS} cards at a time.
          </p>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Quizlet (export text) and Knowt (PDF export or pasted text)
// ---------------------------------------------------------------------------

const PLACEHOLDER = 'One card per line, for example:\nMitosis — Cell division that makes two identical cells\nMeiosis — Cell division that makes gametes'

function TextImporter({ source, onImport }: { source: 'quizlet' | 'knowt'; onImport: (deck: Deck) => void }) {
  const knowt = source === 'knowt'
  const [name, setName] = useState('')
  const [nameTouched, setNameTouched] = useState(false)
  const [text, setText] = useState('')
  const [pdfPairs, setPdfPairs] = useState<CardPair[] | null>(null)
  const [pdfBusy, setPdfBusy] = useState(false)
  const [readingFile, setReadingFile] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const textFileRef = useRef<HTMLInputElement>(null)
  const pdfFileRef = useRef<HTMLInputElement>(null)

  const textPairs = useMemo(() => parseFlashcardText(text), [text])
  const pairs = pdfPairs ?? textPairs
  const tooMany = pairs.length > MAX_IMPORT_CARDS
  const canImport = pairs.length > 0 && !tooMany && !pdfBusy && !readingFile

  const onTextFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 1_500_000) {
      setError('That text file is larger than 1.5 MB. Split it into smaller files.')
      return
    }
    setError(null)
    setReadingFile(true)
    try {
      const content = await file.text()
      if (!content.trim()) {
        setError('That file is empty.')
        return
      }
      setPdfPairs(null)
      setText(content)
      if (!nameTouched) setName(file.name.replace(/\.[^.]+$/, '').slice(0, 60))
    } catch {
      setError('Could not read that file. Copy its text and paste it below.')
    } finally {
      setReadingFile(false)
    }
  }

  const onPdfFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    // A new file replaces any earlier PDF preview, even if reading it fails.
    setPdfPairs(null)
    setError(null)
    if (file.size > 20 * 1024 * 1024) {
      setError('That PDF is larger than 20 MB. Export a smaller set or paste the text.')
      return
    }
    setPdfBusy(true)
    try {
      const result = await parseKnowtPdf(await file.arrayBuffer())
      if (result.pairs.length === 0) {
        setError('We could not find a two-column card table in that PDF. Open the PDF, copy the terms and definitions, and paste them below.')
        return
      }
      setPdfPairs(result.pairs)
      setText('')
      if (!nameTouched) setName((result.title ?? file.name.replace(/\.pdf$/i, '')).slice(0, 60))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that PDF. Paste the terms and definitions instead.')
    } finally {
      setPdfBusy(false)
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const deckName = name.trim()
    if (!deckName) {
      setError('Name this deck first.')
      return
    }
    if (pairs.length === 0) {
      setError('Add at least one term and definition pair first.')
      return
    }
    if (tooMany) {
      setError(`This import has ${pairs.length} cards. The limit is ${MAX_IMPORT_CARDS}; split it into smaller decks.`)
      return
    }
    setError(null)
    onImport(buildDeck({ name: deckName, source, pairs }))
  }

  return (
    <div>
      <HelpCard title={knowt ? 'Import from Knowt' : 'Import from Quizlet'}>
        {knowt ? (
          <>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ash">
              Knowt exports sets as a PDF. Choose the PDF from Knowt and JustAnEmpire reads its two-column card
              table.
            </p>
            <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-[12.5px] leading-relaxed text-ash">
              <li>
                In Knowt, open your flashcard set and choose the three-dot menu →{' '}
                <span className="font-semibold text-ivory">Export as PDF</span>.
              </li>
              <li>Choose that PDF below, or paste copied terms and definitions.</li>
              <li>Check the preview, name the deck, and import.</li>
            </ol>
            <p className="mt-2.5 text-[12px] leading-relaxed text-faint">
              Knowt does not offer a public API or text export. If a PDF is not a two-column table, copy the cards
              from the PDF and paste them into the text box.
            </p>
          </>
        ) : (
          <>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ash">
              Quizlet has no public API. Use Quizlet’s own export text and paste it below.
            </p>
            <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-[12.5px] leading-relaxed text-ash">
              <li>
                Open your set on quizlet.com, choose the three-dot menu, then{' '}
                <span className="font-semibold text-ivory">Export</span>.
              </li>
              <li>
                Pick how to split terms and definitions, then select{' '}
                <span className="font-semibold text-ivory">Copy text</span>.
              </li>
              <li>Paste it below. Tabs, commas, spaced dashes, pipes, and two-line pairs all work.</li>
            </ol>
            <p className="mt-2.5 text-[12px] leading-relaxed text-faint">
              Export is available for sets you created. Quizlet does not include images in exports.
            </p>
          </>
        )}
      </HelpCard>

      <form className="mt-4" onSubmit={submit}>
        <label htmlFor={`${source}-deck-name`} className="mb-1.5 block text-[12.5px] font-semibold text-ash">
          Deck name
        </label>
        <TextInput
          id={`${source}-deck-name`}
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setNameTouched(true)
            if (error) setError(null)
          }}
          placeholder={knowt ? 'Knowt · Spanish Sample' : 'Quizlet · Biology Unit 3'}
          maxLength={60}
          autoComplete="off"
          disabled={pdfBusy}
        />

        {knowt && (
          <div className="mt-3">
            <input
              ref={pdfFileRef}
              type="file"
              accept=".pdf,application/pdf"
              className="sr-only"
              aria-label="Knowt PDF export"
              tabIndex={-1}
              onChange={(e) => void onPdfFile(e)}
            />
            <Button variant="secondary" className="w-full" loading={pdfBusy} onClick={() => pdfFileRef.current?.click()}>
              <FileUp size={15} aria-hidden /> {pdfBusy ? 'Reading PDF…' : 'Choose Knowt PDF'}
            </Button>
            <p className="mt-1.5 text-center text-[11.5px] text-faint">Read on this device. Nothing is uploaded.</p>
          </div>
        )}

        <div className="mt-3">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor={`${source}-flashcard-text`} className="text-[12.5px] font-semibold text-ash">
              {pdfPairs ? 'Or paste text instead of the PDF' : 'Flashcard text'}
            </label>
            <button
              type="button"
              onClick={() => textFileRef.current?.click()}
              className="rounded-[6px] text-[11.5px] font-semibold text-gold underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              Load .txt / .csv
            </button>
            <input
              ref={textFileRef}
              type="file"
              accept=".txt,.csv,.tsv,text/plain,text/csv,text/tab-separated-values"
              className="sr-only"
              aria-label="Load text or CSV file"
              tabIndex={-1}
              onChange={(e) => void onTextFile(e)}
            />
          </div>
          <TextArea
            id={`${source}-flashcard-text`}
            rows={6}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              if (pdfPairs) setPdfPairs(null)
              if (error) setError(null)
            }}
            placeholder={PLACEHOLDER}
            spellCheck={false}
            disabled={pdfBusy}
          />
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-faint">
            One pair per line. Term and definition can be split by a tab, comma, spaced dash, or pipe. Two-line pairs
            also work.
          </p>
        </div>

        {pairs.length > 0 && (
          <div className="mt-3 rounded-[14px] border border-line bg-charcoal/45 p-3.5" aria-live="polite">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12.5px] font-semibold text-gold">
                {pairs.length} {pairs.length === 1 ? 'card' : 'cards'} detected
              </p>
              {pdfPairs && <span className="text-[11px] font-semibold text-ash">From PDF</span>}
            </div>
            <ul className="mt-2 space-y-2">
              {pairs.slice(0, 2).map((pair, i) => (
                <li
                  key={`${i}-${pair.front.slice(0, 24)}`}
                  className="rounded-[10px] border border-line bg-slate/50 px-3 py-2 text-[12.5px] leading-snug"
                >
                  <p className="line-clamp-2 font-semibold text-ivory">{pair.front}</p>
                  <p className="mt-0.5 line-clamp-2 text-ash">{pair.back}</p>
                </li>
              ))}
            </ul>
            {pairs.length > 2 && (
              <p className="mt-2 text-[11.5px] text-faint">
                + {pairs.length - 2} more {pairs.length - 2 === 1 ? 'card' : 'cards'}
              </p>
            )}
            {tooMany && (
              <p className="mt-2 text-[12px] text-[#FFB06A]">
                The limit is {MAX_IMPORT_CARDS} cards. Split the set into smaller decks.
              </p>
            )}
          </div>
        )}

        {pairs.length === 0 && text.trim().length > 0 && (
          <p className="mt-2 text-[12px] leading-snug text-ash" role="status">
            No card pairs found yet. Put the term and definition on one line with a tab, comma, spaced dash, or pipe
            between them.
          </p>
        )}

        {error && <ErrorNote>{error}</ErrorNote>}

        <Button type="submit" variant="primary" className="mt-4 w-full" disabled={!canImport}>
          {pairs.length > 0 ? `Import ${pairs.length} ${pairs.length === 1 ? 'card' : 'cards'}` : 'Import deck'}
        </Button>
      </form>
    </div>
  )
}

export function QuizletImporter({ onImport }: { onImport: (deck: Deck) => void }) {
  return <TextImporter source="quizlet" onImport={onImport} />
}

export function KnowtImporter({ onImport }: { onImport: (deck: Deck) => void }) {
  return <TextImporter source="knowt" onImport={onImport} />
}
