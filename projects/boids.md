---
title: GPU And CPU Parallel Boid Simulations
order: 7
image: Parallel_boid_sim_thumbnail.jpg
id: card-boids
technologies:
  - OpenGL
  - CUDA
  - C++
  - Rust
  - Multithreading
  - GPU Programming
  - Shared Memory
  - Memory Tiling
  - Locks
  - Performance Optimisation
  - Simulation
---

I implemented a **flocking simulation** using two approaches: a multithreaded **Rust** program for CPU parallelism and a **GPU** version in **CUDA/C++**.
The **Rust** implementation scales across CPU cores using **multithreading**, while the CUDA version is optimised with **shared memory** and **memory tiling** to accelerate performance on the GPU.
