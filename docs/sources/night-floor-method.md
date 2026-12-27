# Weighing data centres from outside: the method, written down before the truth was looked at (27 December 2026)
1. Hourly electricity demand of a grid (Ireland: quarter-hours averaged to hours). Local time.
2. A night runs noon to noon. Its floor = the lowest mean of three hours in a row. Nights with any missing hour, or an hour below half or above twice the year's median night floor, are left out.
3. A year's floor = the mean of its 20 quietest nights.
4. Growth of the floor since the base year = the estimate of growth in load that never sleeps, in MW.
5. Test: Ireland, where the statistics office meters data centres. Truth = its yearly GWh / hours in the year, growth since the same base year.
6. Pass if the estimate is within 25% of the truth over the whole period. Otherwise the method is not used on places without a truth.
7. Then, and only then: Virginia (Dominion zone), and its neighbours as controls.

## Result of the test as written, and one change made afterwards
- Ireland 2015 to 2025: floor +990 MW, metered data centres +733 MW. 35% too high: FAILED (limit 25%). So the floor is not used as an estimate of data centres anywhere.
- Change made after seeing results, for a physical reason: "lowest three hours" could fall at midday where there is much rooftop solar, which is not a night at all. From here on only hours between midnight and 06:00 local time count. The Irish test is repeated with it and both results are shown.
- The same test with night hours only: floor +988 MW, meters +733 MW, still 35% too high: FAILED. Year by year the floor's rise was between 12% and 114% above the meters.
- Control: Northern Ireland, in the same files, went down by 102 MW over the same years.
- US zones are compared from 2022. Lockdowns (2020), California's planned blackouts (2019) and the Texas blackout (February 2021) put nights among the quietest that were not ordinary nights. That choice was also made after seeing the first run.
- The first run was in Python, from the raw files. `scripts/night.ts` was written afterwards, separately. The two agree on every zone and year.

What the author knew beforehand: roughly how much Ireland's data centres use (Hum has an answer on it), so the test was not blind in that sense. The recipe and the limit were written before the comparison was made, and were not adjusted to make it pass.

# The second attempt: the shift

The recipe is in `night-method-2.md`, unchanged since it was sealed (`night-method-2.tsr`, 27 December 2026, 10:59:13 UTC, before it was run). Check it with `openssl ts -verify -in night-method-2.tsr -data night-method-2.md -CAfile ../../data/witness/freetsa-ca.pem -untrusted ../../data/witness/freetsa-tsa.crt`.

- Test 1, Ireland, 2015 to 2025: +1,170 MW against +733 on the meters. 60% too high in the last year, middle error 40%: FAILED.
- Test 2, the Netherlands, 2019 to 2025: +271, +524, -276, -658, -205, +254 MW against a count that climbs from +49 to +333. The last year is 24% too low, inside the limit; the middle error is 311%: FAILED.
- So neither method is used anywhere. Why it can't work: other demand is changing shape as well, and in a country as large as the Netherlands an ordinary year moves the total by more than all the growth of its data centres.
- No third attempt has been made. If there is one, it has to be sealed first and counted here.
