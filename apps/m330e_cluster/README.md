# 330e M Cluster

An M-style instrument cluster for a 2020 BMW 330e (iDrive 7), made from bimmer-lab's Cluster Themes 0.19.11 (MIT).

![On the simulator](../../docs/images/330e-petrol.jpg)

**Only run on the Mac simulator so far. Not yet tried in a car.** Before driving with it, do the [parked check](../../docs/CAR-CHECK.md): BMW's warnings must show over it.

- **Left:** speed (0-260 km/h).
- **Light by the speed needle:** blue while the engine is off, red while it runs.
- **Middle:** the phone's map (Maps on cluster), black without one. The driver camera's spot above it stays clear.
- **Right:** revs (0-7000), gear and drive mode.
- **Corner dials with their figures:** battery over petrol on the left, water over oil on the right. Battery and petrol turn red when low; water and oil are blue when cold and red when hot.
- **Bottom:** clock, range (the car's own figure), outside temperature.

`--` means the car isn't sending that value now. The app only reads from the car.

## Settings to check

- **Time zone (clock):** Eastern Europe by default. Its summer-time dates can differ from yours by some days.
- **Fuel tank size:** 40 L, as [auto-data.net](https://www.auto-data.net/en/bmw-3-series-sedan-g20-330e-292hp-plug-in-hybrid-steptronic-37654) lists for the 330e.

## Needs

cluster-render, and Maps on cluster for the map, both from `robertnisipeanu/idrive-apps`. Set Cluster Themes to Off: two apps can't draw the cluster at once.
