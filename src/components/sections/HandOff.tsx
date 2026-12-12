const keep = ['Structural concept', 'Systems design', 'Coordination with the architect', 'The final decision on every element']
const hand = [
  ['Tracing plans into walls, doors and rooms', 'Revit elements'],
  ['Escape routes, stairs and corridors', 'MBO §§ 33–36'],
  ['Guards, room heights and daylight', 'MBO §§ 38, 47'],
  ['Accessible doors and circulation', 'DIN 18040-1'],
  ['Differences between federal states', 'LBO'],
]

export function HandOff() {
  return (
    <section id="handoff" className="handoff" aria-labelledby="handoff-title">
      <h2 id="handoff-title">Keep the Engineering. Hand Off the Regulations.</h2>
      <div className="handoff-cols">
        <div>
          <h3>Stays on Your Desk</h3>
          <ul className="keep">
            {keep.map((k) => (
              <li key={k}>{k}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Goes to the Model</h3>
          <ul className="hand">
            {hand.map(([k, s]) => (
              <li key={k}>
                <span>{k}</span>
                <span className="src" translate="no">
                  {s}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
