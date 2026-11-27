import { useEffect, useState } from "react";
import { qrDataUrl, passBlob } from "../lib/qr";
import { saveFile } from "../lib/download";
import { barberName, serviceNames, shortDate, t12 } from "../lib/format";
import { useToast } from "./Toast";

export function StatusPill({ status }) {
  return <span className={"pill s-" + status.split(" ")[0].toLowerCase()}>{status}</span>;
}

export default function QrPass({ booking: b }) {
  const [src, setSrc] = useState("");
  const toast = useToast();

  useEffect(() => {
    let live = true;
    qrDataUrl(b).then((u) => live && setSrc(u)).catch(() => {});
    return () => { live = false; };
  }, [b]);

  const save = async () => {
    try {
      await saveFile(`${b.ref}-appointment.png`, await passBlob(b));
    } catch {
      toast("Couldn't save. Take a screenshot of the pass instead.");
    }
  };

  const copy = () =>
    navigator.clipboard?.writeText(b.ref).then(() => toast("Code copied"), () => toast("Your code is " + b.ref));

  return (
    <div className="pass">
      <div className="pass-qr">{src ? <img src={src} alt={`QR code for booking ${b.ref}`} /> : <div className="qr-wait" />}</div>
      <div className="pass-info">
        <div className="pass-top"><span className="ref">{b.ref}</span><StatusPill status={b.status} /></div>
        <p className="pass-when">{shortDate(b.date)}, {t12(b.time)}</p>
        <p className="sub">{serviceNames(b.services)} · {barberName(b.barber)}</p>
        <div className="row-btns">
          <button className="btn solid sm" onClick={save}>Save QR</button>
          <button className="btn line sm" onClick={copy}>Copy code</button>
        </div>
      </div>
    </div>
  );
}
