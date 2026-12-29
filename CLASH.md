# Clash and rating saves

The ranking model borrows rating uncertainty and opponent reliability from [Mark Glickman’s Glicko-2 example](https://www.glicko.net/glicko/glicko2.pdf). It uses a custom online logistic update per comparison. It omits volatility estimation and inactivity periods. These settings are design choices and have not been calibrated on a population.

Every title starts at 1500 with a 160-point standard deviation. The uncertainty floor is 45. For each side independently, q = ln(10)/400, g = 1/sqrt(1+3q²Vopponent/π²), k = qg, and expected score E = logistic(k × rating difference). Updated variance is 1/(1/V + weight × k²E(1−E)). The score moves by updated variance × k × weight × (result − E). The floor applies to the variance stored for next time.

Slight, ordinary and strong wins score 0.65, 0.85 and 1. Draws score 0.5 and skips have no effect. After n previous meetings the category weight is (1+n)^−1.5 within the category. Overall weight is 0.45 × (1+n/2)^−1.5 across categories. The picker prioritises less-tested titles, comparable opponents and fresh pairs. Rebuilding from the saved log also powers undo and replay. Historical standings are recalculated. Ambiguous old IDs shared by bulk imports cannot reliably identify individual titles and are excluded from those titles’ new standings.

Settings → Rating saves stores local snapshots included in Full backup. Load ratings matches the title name and creation date and keeps later reviews. Reset ratings clears category scores, including saved draft scores, and moves score-only entries to the recovery save. Clash can be restored or reset independently. Clearing browser storage erases local saves. Export a Full backup for long-term retention.
