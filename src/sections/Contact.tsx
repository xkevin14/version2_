import { AnimatePresence, motion } from 'motion/react'
import { useState, type FormEvent } from 'react'
import { services, stops } from '../content'
import { chooseMatter, serviceOf, useChoices } from '../state'
import { Button } from './Button'
import { Closing } from './Closing'

export function Contact() {
  const choices = useChoices()
  const { matter, situation, papers } = choices
  // «Otra consulta» vale hasta que se elige un área, aquí o en otra sección.
  const [otherSince, setOtherSince] = useState<typeof choices | null>(null)
  const other = otherSince === choices
  const [draft, setDraft] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const greeting = 'Estimado abogado Arismendi:'

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const have = papers.length && !other ? `\n\nDocumentación disponible: ${papers.map((p) => p[0].toLowerCase() + p.slice(1)).join(', ')}.` : ''
    setCopied(false)
    setDraft(
      `${greeting}\n\nMi nombre es ${data.get('nombre')} y solicito una consulta sobre ${other ? 'otro asunto' : serviceOf(matter).name.toLowerCase()}.\n\n${data.get('mensaje')}${have}\n\nCorreo de contacto: ${data.get('correo')}`,
    )
  }

  return (
    <section id="contacto" className="contact" data-stop="9" aria-labelledby="contacto-titulo" style={{ '--bg': stops[9].bg, '--accent': stops[9].accent } as React.CSSProperties}>
      <div className="contact-copy">
        <h2 id="contacto-titulo" className="title" data-reveal>Solicite una consulta</h2>
        <p className="lead">Describa brevemente su asunto. Reserve los datos confidenciales para la reunión.</p>
        <p className="secret">El secreto profesional ampara toda la información desde el primer contacto, se contrate o no el servicio.</p>
      </div>
      <div className="letter">
        <AnimatePresence mode="wait" initial={false}>
          {draft === null ? (
            <motion.form key="form" onSubmit={submit} exit={{ opacity: 0, y: -10 }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
              <p className="hello">{greeting}</p>
              <label>Nombre completo<input name="nombre" autoComplete="name" required /></label>
              <label>Área de consulta
                <select name="servicio" value={other ? 'otra' : matter} onChange={(e) => (e.target.value === 'otra' ? setOtherSince(choices) : chooseMatter(services[e.target.selectedIndex].id))}>
                  {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  <option value="otra">Otra consulta</option>
                </select>
              </label>
              <label className="full">Descripción del asunto
                <textarea name="mensaje" rows={3} key={situation} defaultValue={situation && `${situation}.`} required />
              </label>
              <label>Correo electrónico<input name="correo" type="email" autoComplete="email" required /></label>
              <Button>Preparar solicitud</Button>
              <p className="note">La solicitud se redacta aquí para que usted la copie y la envíe.</p>
            </motion.form>
          ) : (
            <motion.div key="draft" className="draft" role="status" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
              <h3>Solicitud lista para copiar y enviar</h3>
              <pre>{draft}</pre>
              <div className="actions">
                <Button done={copied} onClick={() => navigator.clipboard.writeText(draft).then(() => setCopied(true), () => setCopied(false))}>
                  {copied ? 'Solicitud copiada' : 'Copiar solicitud'}
                </Button>
                <Button kind="glass" onClick={() => setDraft(null)}>Redactar otra</Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <Closing />
    </section>
  )
}
