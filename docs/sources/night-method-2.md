# Weighing data centres from outside, second attempt: the shift, not the floor
Written on 27 December 2026, before it was run on anything. The first attempt (the night floor) failed on Ireland, 35% too high.

Idea. Data centres use nearly the same power at every hour. Everything else comes in waves. If other demand grows, the spread of a year's hours stretches. If flat load is added, the spread shifts up. Measure the shift.

Recipe.
1. Hourly demand, local time. Only dark winter hours: January, February, November, December, from 17:00 to 05:59. No solar panel works then, so rooftop solar cannot disturb it.
2. For each year, the 5th, 6th, ... 95th percentile of those hours (91 numbers, linear interpolation).
3. Fit a straight line by least squares: this year's percentiles = shift + stretch x the base year's percentiles.
4. The shift, in MW, is the estimate of flat load added since the base year. Nothing is adjusted afterwards.
5. Years without all four months are left out.

Test 1, Ireland. Base 2015. Truth: Central Statistics Office, table MEC02, data centres, GWh / hours in the year, growth since 2015.
Test 2, the Netherlands. Base: the first year from 2019 on for which both hourly load and Statistics Netherlands' figure for data centres exist. Truth: that figure, growth since the same year. I have not looked at how the Dutch hourly data behaves.

Pass mark, both tests: the estimate for the last year is within 25% of the truth, and the middle error over all years from 2019 (Ireland) or from the second year after the base (Netherlands) is within 25%.

What happens next. If both pass: Virginia's zone and the other US zones may be given an estimate, with the largest error seen in the tests as its margin. If either fails: no estimate for any place, and the failure is published like the first.
Third attempts after a failure must be counted and shown.
