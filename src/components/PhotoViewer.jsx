// Full-screen photo gallery. Loaded on demand from the property page.
import Lightbox from 'yet-another-react-lightbox';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import Counter from 'yet-another-react-lightbox/plugins/counter';
import 'yet-another-react-lightbox/styles.css';
import 'yet-another-react-lightbox/plugins/counter.css';
import { cld } from '../lib/image';

export default function PhotoViewer({ index, close, images, title }) {
  return (
    <Lightbox
      open={index >= 0}
      index={Math.max(index, 0)}
      close={close}
      slides={images.map((im) => ({ src: cld(im.url, 2000), alt: title, width: im.width || undefined, height: im.height || undefined }))}
      plugins={[Zoom, Counter]}
      animation={{ swipe: 320 }}
      controller={{ closeOnBackdropClick: true }}
      styles={{ container: { backgroundColor: 'rgba(0,5,47,.96)' } }}
    />
  );
}
