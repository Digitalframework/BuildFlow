import { CaretRightFilled, PauseOutlined } from '@ant-design/icons'
import { Button } from 'antd'
import { useInView } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { site } from '@/config/site'
import { PlanSvg } from '../demo/PlanSvg'

/** `at` is the chapter start in seconds of the film set in config/site.ts. */
const chapters = [
  { at: 0, title: 'Open the AI Result', text: 'The drainage model opens with all 322 pipes waiting for review.' },
  { at: 7.5, title: 'See the Applied Rule', text: 'Select a pipe to see its dimensions and the DIN standards assigned to it.' },
  { at: 14, title: 'Check It by Hand', text: 'The legal basis and a technical note show what still needs your judgement.' },
  { at: 17.5, title: 'Approve or Flag', text: 'Reviewed pipes turn green. Pipes with an open question turn red.' },
]

const STEP_MS = 3500

export function ReviewVideo() {
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const visible = useInView(frame)
  const { src, poster, captions } = site.promoVideo
  const last = chapters.length - 1

  // Storyboard playback. Pauses itself while the frame is off screen.
  useEffect(() => {
    if (src || !playing || !visible) return
    const id = window.setTimeout(() => {
      setStep(step + 1)
      if (step + 1 >= last) setPlaying(false)
    }, STEP_MS)
    return () => window.clearTimeout(id)
  }, [src, playing, step, visible, last])

  const choose = (i: number) => {
    setPlaying(false)
    setStep(i)
    if (video.current) video.current.currentTime = chapters[i].at
  }

  const toggle = () => {
    if (!playing && step === last) setStep(0)
    setPlaying(!playing)
  }

  return (
    <section id="review" className="review" aria-labelledby="review-title">
      <div className="review-head">
        <h2 id="review-title">You Hold the Green Pen</h2>
        <p>
          German checking engineers mark up plans in green. Our AI prepares the model and shows every rule it applied.
          The green entry stays yours.
        </p>
      </div>
      <div className="review-body">
        <div className="frame" ref={frame}>
          {src ? (
            <video
              ref={video}
              src={src}
              poster={poster ?? undefined}
              width={1280}
              height={720}
              controls
              playsInline
              preload="metadata"
              aria-label="Film: reviewing drainage pipes rule by rule. German on-screen text, no speech"
              aria-describedby="review-chapters"
              onTimeUpdate={(e) => {
                const t = e.currentTarget.currentTime
                setStep(Math.max(0, chapters.findLastIndex((c) => t >= c.at)))
              }}
            >
              {captions && <track kind="captions" src={captions} srcLang="en" label="English" default />}
            </video>
          ) : (
            <>
              <PlanSvg stage={step} title={`Storyboard, ${chapters[step].title}: ${chapters[step].text}`} />
              <div className="frame-bar">
                <Button
                  type="primary"
                  icon={playing ? <PauseOutlined aria-hidden /> : <CaretRightFilled aria-hidden />}
                  onClick={toggle}
                >
                  {playing ? 'Pause Storyboard' : 'Play Storyboard'}
                </Button>
                <span>Film to follow</span>
              </div>
            </>
          )}
        </div>
        <ol className="chapters" id="review-chapters">
          {chapters.map((c, i) => (
            <li key={c.title}>
              <button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => choose(i)}>
                <b>{c.title}</b>
                <span>{c.text}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
