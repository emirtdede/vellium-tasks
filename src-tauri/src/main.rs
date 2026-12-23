#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(all(not(debug_assertions), not(feature = "custom-protocol")))]
compile_error!(
    "Release builds of VelliumTasks must enable `--features custom-protocol` so dist/ is embedded."
);

fn main() {
    vellium_tasks_lib::run();
}
