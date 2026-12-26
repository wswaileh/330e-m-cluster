# 330e M Cluster

An M-style instrument cluster for a 2020 BMW 330e (iDrive 7), made from bimmer-lab's Cluster Themes 0.19.11 (MIT).

![On the simulator](../../docs/images/330e-petrol.jpg)

**Only run on the Mac simulator so far. Not yet tried in a car.** Before driving with it, do the [parked check](../../docs/CAR-CHECK.md): BMW's warnings must show over it.

- **Left:** speed (0-240 km/h). Under it the hybrid battery: electric range, power (minus, with a green bolt, is charging) and temperature.
- **Light by the speed needle:** blue while the engine is off, red while it runs.
- **Middle:** the phone's map (Maps on cluster), black without one. The driver camera's spot above it stays clear.
- **Right:** revs (0-7000), gear, drive mode and petrol range.
- **Corner dials with their figures:** battery over petrol on the left, water over oil on the right. Battery and petrol turn red when low; water and oil are blue when cold and red when hot.
- **Bottom:** clock, total range, outside temperature.

`--` means the car isn't sending that value now. The app only reads from the car.

## Ranges

- **Electric:** learned from your own electric driving; `--` until about 5 km of it. An estimate.
- **Petrol and total:** the car sends one range figure. Set **What the car's range figure is** once you have compared it with BMW's own cluster. Until then RANGE stands under it and the total stays `--`.

## Settings to check

- **Time zone (clock):** Eastern Europe by default. Its summer-time dates can differ from yours by some days.
- **Fuel tank size:** 40 L, as [auto-data.net](https://www.auto-data.net/en/bmw-3-series-sedan-g20-330e-292hp-plug-in-hybrid-steptronic-37654) lists for the 330e.

## Needs

cluster-render, and Maps on cluster for the map, both from `robertnisipeanu/idrive-apps`. Set Cluster Themes to Off: two apps can't draw the cluster at once.
