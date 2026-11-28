use std::fs;
use std::path::Path;

fn repository_reach_throughs_in_commands() -> Vec<String> {
    let commands_dir =
        Path::new(env!("CARGO_MANIFEST_DIR")).join("../../apps/desktop/src-tauri/src/commands");
    let entries = fs::read_dir(&commands_dir).expect("commands directory should be readable");

    let mut violations = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some("rs") {
            continue;
        }
        let filename = path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("unknown");
        let source = fs::read_to_string(&path).unwrap_or_else(|e| {
            panic!("command source {} should be readable: {e}", path.display())
        });
        for (idx, line) in source.lines().enumerate() {
            if line.contains("Repository::new(") {
                violations.push(format!("{filename}:{}: {}", idx + 1, line.trim()));
            }
        }
    }
    violations
}

#[test]
fn tauri_commands_do_not_construct_storage_repositories_directly() {
    let violations = repository_reach_throughs_in_commands();

    assert!(
        violations.is_empty(),
        "Tauri commands must call application services instead of reaching into storage:\n{}",
        violations.join("\n")
    );
}

#[test]
fn storage_application_boundary_is_explicit() {
    let source = fs::read_to_string(
        Path::new(env!("CARGO_MANIFEST_DIR")).join("../luma-storage/src/lib.rs"),
    )
    .expect("storage lib source should be readable");

    assert!(
        !source.contains("pub use repos::*") && !source.contains("pub use services::*"),
        "storage must not wildcard-export internal repositories or services"
    );
    assert!(
        source.contains("CollectionService"),
        "collection operations must have an explicit application service"
    );
}
