# 330e M Cluster

An M-style instrument cluster for a **2020 BMW 330e with iDrive 7**, installed through the community [MGU Store](https://github.com/robertnisipeanu/mgu-store). The phone's map in the middle, and what BMW's hybrid cluster leaves out: the battery's charge, petrol, water and oil in four small dials.

![On petrol](docs/images/330e-petrol.jpg)
![Driving electric: the light by the speed turns blue](docs/images/330e-electric.jpg)

> **Don't install 0.1.0 to 0.1.2.** On Dec 26 2026 version 0.1.2 made a real 330e's instrument cluster go black and restart as soon as the theme was picked (BMW's own came back by itself). Its drawing was too heavy for the cluster.
>
> **Not finished in a car yet.** On Dec 27 2026 version 0.2.0 came up on a real 330e and stayed up, but never got past the first of its checks: the dials showed, the figures didn't. 0.2.1 counts short interruptions and missing reports better and says on the Settings page why a check isn't counting; it has not been in a car. The theme draws from ready-made pictures, about an eighth of the work and less than any full theme of bimmer-lab's set. It starts switched off, comes up in three checks while parked, and switches itself off for good if the cluster goes dark. It can still make the cluster restart: try it only while parked, and do the [parked check](docs/CAR-CHECK.md) first. If BMW's warnings don't show over it, don't drive with it. The pictures above are from a simulator on a Mac, with made-up values and a drawn map.

## Install

1. In the Store, **Sources → Add source**, enter `wswaileh/330e-m-cluster`, then **Branch → main**.
2. Install **Cluster renderer**, and **Maps on cluster** for the map, both from `robertnisipeanu/idrive-apps`.
3. Set **Cluster Themes** to Off if you have it: two apps can't draw the cluster at once.
4. Install **330e M Cluster**, open it once from the apps menu, and follow the [parked check](docs/CAR-CHECK.md) (Arabic).

What it shows and its settings: [apps/m330e_cluster](apps/m330e_cluster/README.md).

## Use at your own risk

An unofficial hobby project, not made, approved or supported by BMW. It draws over BMW's own display and only reads from the car. Set it up while parked. If anything looks wrong, pick Off and BMW's cluster comes back.

## Working on it

`tests/run.sh` runs the tests; `node bench/server.js m330e_cluster` starts the [simulator](bench/README.md).

## Credits and licence

MIT. Made from [bimmer-lab/apps](https://github.com/bimmer-lab/apps) (Cluster Themes 0.19.11) and its M view by [Asksket](https://github.com/Asksket/apps), on [cauliflowermossgrape's MGU App Kit](https://github.com/cauliflowermossgrape/idrive7-apps), whose Redline app the battery readings come from. Drawn through [cluster-render](https://github.com/robertnisipeanu/idrive-apps). Everything else is in the app's [NOTICE](apps/m330e_cluster/NOTICE).
