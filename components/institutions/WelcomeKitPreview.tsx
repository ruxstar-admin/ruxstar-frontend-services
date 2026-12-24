import type { WelcomeKit } from "@/lib/api/colleges";
import styles from "./institutions.module.css";

/** What the college gets: the QR code to its community, the poster, the reel link and the welcome announcement. */
export function WelcomeKitPreview({ kit }: { kit: WelcomeKit }) {
  return (
    <div className={styles.kit}>
      <figure className={styles.kitItem}>
        <img src={kit.qr.url} alt={`QR code opening ${kit.link}`} width={kit.qr.width} height={kit.qr.width} />
        <figcaption>
          <a href={kit.qr.url} download="ruxstar-qr.png" target="_blank" rel="noreferrer">
            Download the QR code
          </a>
          <span>{`Opens ${kit.link.replace(/^https?:\/\//, "")}`}</span>
        </figcaption>
      </figure>
      {kit.poster && (
        <figure className={styles.kitItem}>
          <img src={kit.poster.smaller.at(-1)?.url ?? kit.poster.url} alt="The welcome poster" width={kit.poster.width} height={kit.poster.height} />
          <figcaption>
            <a href={kit.poster.url} download="ruxstar-poster" target="_blank" rel="noreferrer">
              Download the poster
            </a>
          </figcaption>
        </figure>
      )}
      <div className={styles.kitText}>
        <p className={styles.about}>{kit.announcement}</p>
        {kit.reelUrl && (
          <a href={kit.reelUrl} target="_blank" rel="noreferrer noopener">
            Watch the reel
          </a>
        )}
      </div>
    </div>
  );
}
