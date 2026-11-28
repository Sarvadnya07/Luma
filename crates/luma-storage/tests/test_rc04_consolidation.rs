use luma_core::error::LumaError;
use luma_core::ids::{BookId, OperationId};
use luma_core::models::book::DocumentFormat;
use luma_reader::canonical::CanonicalDocument;
use luma_reader::FormatCapabilities;
use luma_storage::events::{DomainEvent, EventBus, EventCategory};
use std::str::FromStr;

#[tokio::test]
async fn test_event_bus_categories_and_listener_isolation() {
    let bus = EventBus::with_capacity(4);
    let mut rx_active = bus.subscribe();
    let rx_dropped = bus.subscribe();
    drop(rx_dropped);

    assert_eq!(bus.subscriber_count(), 1);

    let ev = DomainEvent::BookUpdated {
        book_id: BookId::new(),
    };
    assert_eq!(ev.category(), EventCategory::UiInvalidation);
    assert_eq!(bus.try_publish(ev), 1);

    let received = rx_active.recv().await.expect("active receiver gets event");
    assert_eq!(received.category(), EventCategory::UiInvalidation);

    // Zero receivers does not panic or error
    drop(rx_active);
    assert_eq!(bus.subscriber_count(), 0);
    assert_eq!(
        bus.try_publish(DomainEvent::SettingsChanged {
            key: "theme".to_string()
        }),
        0
    );
}

#[test]
fn test_operation_id_prefix_and_roundtrip() {
    let op = OperationId::new();
    let s = op.to_string();
    assert!(s.starts_with("op_"), "OperationId must use op_ prefix");
    let parsed = OperationId::from_str(&s).expect("parse OperationId");
    assert_eq!(parsed, op);
}

#[test]
fn test_cbr_capability_honesty_and_rejection() {
    let cbr_caps = FormatCapabilities::for_format(DocumentFormat::Cbr);
    assert!(!cbr_caps.supports_fixed_layout);
    assert!(!cbr_caps.supports_page_coordinates);

    let cbz_caps = FormatCapabilities::for_format(DocumentFormat::Cbz);
    assert!(cbz_caps.supports_fixed_layout);
    assert!(cbz_caps.supports_page_coordinates);

    let err = CanonicalDocument::open("archive.cbr", DocumentFormat::Cbr)
        .err()
        .expect("CBR must return UnsupportedFormat");
    assert!(matches!(err, LumaError::UnsupportedFormat(_)));
}
