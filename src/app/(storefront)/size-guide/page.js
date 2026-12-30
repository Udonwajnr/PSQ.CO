import Link from "next/link";
import { InfoPage } from "@/components/storefront/info-page";

export const metadata = {
  title: "Size guide",
  description: "How to measure for a ring, a necklace or a bracelet, with ring sizes in millimetres.",
  alternates: { canonical: "/size-guide" },
};

/** Size is the inside circumference in mm. US = (diameter - 11.63) / 0.8128, to the nearest quarter. */
const rings = [
  [50, "15.9", "5¼"],
  [52, "16.6", "6"],
  [54, "17.2", "6¾"],
  [56, "17.8", "7½"],
  [58, "18.5", "8½"],
];

export default function SizeGuidePage() {
  return (
    <InfoPage title="Size guide" intro="A strip of paper and a ruler are enough. Measure twice, order once.">
      <h2 id="rings">Rings</h2>
      <p>
        Wrap a strip of paper around the base of your finger, mark where it meets and lay it on a ruler. The
        number of millimetres is your size. Between two sizes, take the larger.
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">Our size, mm around</th>
            <th scope="col">Across the inside</th>
            <th scope="col">US, about</th>
          </tr>
        </thead>
        <tbody>
          {rings.map(([size, across, us]) => (
            <tr key={size}>
              <th scope="row">{size}</th>
              <td>{across} mm</td>
              <td>{us}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Wide bands feel tighter, so consider one size up. The{" "}
        <Link href="/blog/find-your-ring-size-at-home">full guide to ring sizes</Link> has more on that.
      </p>
      <h2 id="necklaces">Necklaces</h2>
      <p>
        Lay a piece of string where you want the necklace to sit, then measure the string. Compare it with the
        length on the product page.
      </p>
      <h2 id="bracelets">Bracelets</h2>
      <p>
        Measure your wrist just below the bone and add about 2 cm, so the bracelet can move. A cuff should sit
        close without pressing.
      </p>
      <h2 id="unsure">Still not sure?</h2>
      <p>
        <Link href="/contact">Ask us</Link> before you order. Tell us the piece and your measurement.
      </p>
    </InfoPage>
  );
}
