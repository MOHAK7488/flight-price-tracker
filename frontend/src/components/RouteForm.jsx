import { useState } from "react";
import { supabase } from "../supabaseClient";

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "SGD", "AED"];

const emptyForm = {
  origin: "",
  destination: "",
  depart_date: "",
  return_date: "",
  currency: "INR",
  threshold_price: "",
};

export default function RouteForm({ userId, onAdded }) {
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const origin = form.origin.trim().toUpperCase();
    const destination = form.destination.trim().toUpperCase();

    if (origin.length !== 3 || destination.length !== 3) {
      setError("Origin and destination should be 3-letter IATA codes, e.g. BLR.");
      return;
    }
    if (!form.depart_date) {
      setError("Pick a departure date.");
      return;
    }
    if (!form.threshold_price || Number(form.threshold_price) <= 0) {
      setError("Set a target price above zero.");
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from("routes").insert({
      user_id: userId,
      origin,
      destination,
      depart_date: form.depart_date,
      return_date: form.return_date || null,
      currency: form.currency,
      threshold_price: Number(form.threshold_price),
    });
    setSubmitting(false);

    if (error) {
      setError(`Couldn't save that route: ${error.message}`);
      return;
    }
    setForm(emptyForm);
    onAdded();
  }

  return (
    <div className="panel">
      <div className="panel__title">Add a route to watch</div>
      <form onSubmit={handleSubmit}>
        <div className="field-grid">
          <div className="field field--iata">
            <label htmlFor="origin">From</label>
            <input
              id="origin"
              placeholder="BLR"
              maxLength={3}
              value={form.origin}
              onChange={(e) => update("origin", e.target.value)}
            />
          </div>
          <div className="field field--iata">
            <label htmlFor="destination">To</label>
            <input
              id="destination"
              placeholder="DEL"
              maxLength={3}
              value={form.destination}
              onChange={(e) => update("destination", e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="depart">Depart</label>
            <input
              id="depart"
              type="date"
              value={form.depart_date}
              onChange={(e) => update("depart_date", e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="return">Return (optional)</label>
            <input
              id="return"
              type="date"
              value={form.return_date}
              onChange={(e) => update("return_date", e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="threshold">Alert at or below</label>
            <div className="field-price">
              <select
                aria-label="Currency"
                value={form.currency}
                onChange={(e) => update("currency", e.target.value)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                id="threshold"
                type="number"
                min="0"
                placeholder="5000"
                value={form.threshold_price}
                onChange={(e) => update("threshold_price", e.target.value)}
              />
            </div>
          </div>
          <button className="btn-primary" type="submit" disabled={submitting}>
            {submitting ? "Adding\u2026" : "Add to board"}
          </button>
        </div>
        {error && <p className="form-error">{error}</p>}
      </form>
    </div>
  );
}
