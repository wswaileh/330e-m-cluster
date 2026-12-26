# 330e M Cluster

An M-style instrument cluster for a 2020 BMW 330e (iDrive 7), made from bimmer-lab's Cluster Themes 0.19.11 (MIT).

![On the simulator](../../docs/images/330e-petrol.jpg)

**Only run on the Mac simulator so far. Not yet tried in a car.** Before driving with it, do the [parked check](../../docs/CAR-CHECK.md): BMW's warnings must show over it.

- **Left:** speed (0-260 km/h).
- **Light by the speed needle:** blue while the engine is off, red while it runs.
- **Dash beside the speed and the gear:** blue in Hybrid and Electric, red in Sport, else silver.
- **Middle:** the phone's map (Maps on cluster), black without one. The driver camera's spot above it stays clear.
- **Right:** revs (0-7000), gear and drive mode.
- **Corner dials with their figures:** battery (left) and oil (right) in the top corners, petrol and water in the lower ones. The battery's is green while it is being charged. Their rims are red where petrol or charge runs low and where water or oil is too hot, blue where it is cold.
- **Bottom, as BMW has it:** range (the car's own figure) and clock on the left, outside temperature on the right.

`--` means the car isn't sending that value now. The app only reads from the car.

## Settings to check

- **Time zone (clock):** Eastern Europe by default. Its summer-time dates can differ from yours by some days.
- **Fuel tank size:** 40 L, as [auto-data.net](https://www.auto-data.net/en/bmw-3-series-sedan-g20-330e-292hp-plug-in-hybrid-steptronic-37654) lists for the 330e.

## Needs

cluster-render, and Maps on cluster for the map, both from `robertnisipeanu/idrive-apps`. Set Cluster Themes to Off: two apps can't draw the cluster at once.
