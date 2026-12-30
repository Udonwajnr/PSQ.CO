/** An address as it would be written on a parcel. `country` is already a name. */
export function AddressLines({ address }) {
  const { recipientName, street, streetExtra, city, state, postalCode, country, phone } = address;
  const lines = [recipientName, street, streetExtra, [city, state, postalCode].filter(Boolean).join(", ")];
  return (
    <address className="break-words not-italic">
      {[...lines, country, phone].filter(Boolean).map((line, index) => (
        <span key={index} className="block">
          {line}
        </span>
      ))}
    </address>
  );
}
