import reviewPipes from '@/assets/Review_Pipes.mp4'
import reviewPipesPoster from '@/assets/review-pipes-poster.webp'

/** Everything you are likely to replace before launch lives here. */
export const site = {
  /** Working title. Replace with your company name (also in index.html). */
  name: 'Regelwerk',
  /** Shown in the footer once set, for example 'hello@your-domain.de'. */
  contactEmail: null as string | null,
  /**
   * Review film, imported from src/assets. To swap it, change the imports above.
   * Chapter times are in components/sections/ReviewVideo.tsx.
   * `captions` takes a WebVTT path in public/media, needed once a film has speech.
   * While src is null, the page plays the illustrated storyboard instead.
   */
  promoVideo: {
    src: reviewPipes as string | null,
    poster: reviewPipesPoster as string | null,
    captions: null as string | null,
  },
}
