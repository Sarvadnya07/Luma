mod commands;
mod context;

use context::{LumaAppContext, LumaAppContextConfig};
use tauri::Manager;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

// ============================================================================
// Constants – configuration defaults
// ============================================================================

const DEFAULT_RUST_LOG: &str = "info,luma=debug";
const DEFAULT_DATA_DIR_NAME: &str = "data";
const INIT_LOG_MESSAGE: &str = "Luma Backend-01 Application Services and Event Bridge active";
const DATA_DIR_ENV_VAR: &str = "LUMA_DATA_DIR";

// ============================================================================
// Application Configuration
// ============================================================================

struct AppConfig {
    data_dir: std::path::PathBuf,
    log_filter: String,
}

impl AppConfig {
    fn from_env() -> Self {
        let log_filter = std::env::var("RUST_LOG").unwrap_or_else(|_| DEFAULT_RUST_LOG.to_string());

        let data_dir = std::env::var(DATA_DIR_ENV_VAR)
            .ok()
            .map(std::path::PathBuf::from)
            .unwrap_or_else(|| {
                std::env::current_dir()
                    .unwrap_or_else(|_| std::path::PathBuf::from("."))
                    .join(DEFAULT_DATA_DIR_NAME)
            });

        Self {
            data_dir,
            log_filter,
        }
    }
}

// ============================================================================
// Main
// ============================================================================

fn main() {
    let config = AppConfig::from_env();

    // Setup logging
    tracing_subscriber::registry()
        .with(tracing_subscriber::EnvFilter::new(&config.log_filter))
        .with(tracing_subscriber::fmt::layer())
        .init();

    let env_data_dir = std::env::var_os(DATA_DIR_ENV_VAR).map(std::path::PathBuf::from);
    let fallback_data_dir = config.data_dir;

    tauri::Builder::default()
        .setup(move |app| {
            let data_dir = env_data_dir.unwrap_or_else(|| {
                app.path()
                    .app_data_dir()
                    .unwrap_or(fallback_data_dir)
            });

            tracing::info!("Initializing LumaAppContext at: {}", data_dir.display());
            let context = LumaAppContext::try_new(LumaAppContextConfig::new(&data_dir))
                .map_err(|e| {
                    tracing::error!(error = %e, path = %data_dir.display(), "Fatal database initialization failure");
                    rfd::MessageDialog::new()
                        .set_level(rfd::MessageLevel::Error)
                        .set_title("Luma Startup Error")
                        .set_description(format!(
                            "Luma could not open its library database at:\n{}\n\nError: {e}",
                            data_dir.display()
                        ))
                        .set_buttons(rfd::MessageButtons::Ok)
                        .show();
                    e
                })?;
            context.spawn_event_bridge(app.handle().clone());
            app.manage(context);
            tracing::info!("{}", INIT_LOG_MESSAGE);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // Library & Bulk
            commands::list_books,
            commands::get_book_details,
            commands::bulk_add_tags,
            commands::bulk_add_to_collection,
            commands::bulk_trash_books,
            commands::bulk_set_reading_status,
            // Books
            commands::update_book_metadata,
            commands::set_reading_status,
            commands::trash_book,
            commands::restore_book,
            commands::delete_book_permanently,
            commands::get_book_cover_data_url,
            // Import & File Picker
            commands::pick_import_files,
            commands::pick_import_directory,
            commands::import_files,
            commands::import_directory,
            commands::import_file_bytes,
            commands::reconcile_library_files,
            // Collections, Tags, Authors, Series
            commands::list_collections,
            commands::create_collection,
            commands::add_books_to_collection,
            commands::remove_book_from_collection,
            commands::delete_collection,
            commands::list_tags,
            commands::add_tag_to_book,
            commands::remove_tag_from_book,
            commands::list_authors,
            commands::list_series,
            // Search
            commands::search_library,
            // Reader
            commands::open_reader_document,
            commands::get_reader_chapter,
            commands::get_reader_pdf_page,
            commands::get_book_file_bytes,
            commands::search_document,
            commands::get_document_structure,
            commands::get_document_node_text,
            commands::get_document_range_text,
            commands::get_document_paragraph,
            commands::get_document_headings,
            commands::get_document_resources,
            commands::read_document_resource,
            commands::get_document_citation,
            commands::search_document_canonical,
            // Reading Progress & Sessions
            commands::get_reading_progress,
            commands::save_reading_progress,
            commands::start_reading_session,
            commands::complete_reading_session,
            commands::get_reading_analytics,
            // Knowledge: Notes
            commands::list_notes,
            commands::create_note,
            commands::update_note,
            commands::delete_note,
            // Knowledge: Flashcards & Study
            commands::list_flashcards,
            commands::create_flashcard,
            commands::record_study_review,
            commands::delete_flashcard,
            // Knowledge: Research Workspace
            commands::list_research_projects,
            commands::create_research_project,
            commands::delete_research_project,
            commands::list_research_questions,
            commands::create_research_question,
            commands::list_research_evidence,
            commands::create_research_evidence,
            commands::delete_research_evidence,
            commands::save_research_draft,
            commands::get_research_draft,
            // Bookmarks
            commands::list_bookmarks,
            commands::create_bookmark,
            commands::delete_bookmark,
            // Annotations & Anchor
            commands::list_annotations,
            commands::list_all_annotations,
            commands::save_annotation,
            commands::update_annotation_note,
            commands::delete_annotation,
            commands::resolve_anchor,
            // Settings
            commands::get_setting,
            commands::set_setting,
            commands::get_all_settings,
            // Backup
            commands::create_backup,
            commands::list_backups,
            commands::inspect_backup,
            commands::restore_backup,
            // Maintenance
            commands::maintenance_reconcile_files,
            commands::maintenance_rebuild_search_index,
            commands::maintenance_cleanup_caches,
            commands::maintenance_vacuum_database,
            // Diagnostics
            commands::run_diagnostics,
            // Background Jobs
            commands::get_job_progress,
            commands::cancel_job,
            commands::list_recent_jobs,
        ])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                if let Some(ctx) = window.try_state::<LumaAppContext>() {
                    ctx.shutdown();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running luma application");
}
