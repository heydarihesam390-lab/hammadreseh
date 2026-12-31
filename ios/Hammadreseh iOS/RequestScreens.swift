import SwiftUI

struct RequestsScreen: View {
    @Environment(SchoolStore.self) private var store
    @State private var showForm = false

    var body: some View {
        SchoolPage {
            SectionHeading(title: L("درخواست‌های من", "My Requests"), action: L("درخواست تازه", "New Request")) { showForm = true }
            if store.requests.isEmpty {
                EmptyCard(title: L("هنوز درخواستی ثبت نکرده‌اید", "You Haven’t Submitted a Request Yet"), icon: "tray",
                          detail: L("مرخصی، گواهی یا هر درخواست دیگری را از «درخواست تازه» ثبت کنید و وضعیتش را همین‌جا ببینید.",
                                    "Submit a leave, certificate or other request using “New Request,” then check its status here."))
            } else {
                VStack(spacing: 8) {
                    ForEach(store.requests) { request in
                        RequestCard(request: request)
                    }
                }
            }
            Text(L("درخواست‌ها فقط روی همین دستگاه ذخیره می‌شوند و به مدرسه ارسال نمی‌شوند.",
                   "Requests are saved only on this device and are not sent to the school."))
                .font(.footnote).foregroundStyle(.secondary)
        }
        .navigationTitle(L("درخواست‌ها", "Requests"))
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { showForm = true } label: { Image(systemName: "plus") }
                    .accessibilityLabel(L("درخواست تازه", "New Request"))
            }
        }
        .sheet(isPresented: $showForm) { RequestForm() }
    }
}

private struct RequestCard: View {
    let request: SchoolRequest

    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            HStack(spacing: 8) {
                Label(request.kind.title, systemImage: request.kind.symbol)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.secondary)
                    .labelStyle(.titleAndIcon)
                Spacer(minLength: 0)
                RequestStatusBadge(status: request.status)
            }
            Text(request.subject).font(.headline)
            if !request.detail.isEmpty {
                Text(request.detail)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .lineLimit(3)
            }
            Text(SchoolCalendar.label(request.date))
                .font(.caption)
                .foregroundStyle(.secondary)
        }
        .schoolCard()
        .accessibilityElement(children: .combine)
        .accessibilityLabel(L("\(request.kind.title)، \(request.subject)، وضعیت \(request.status.title)، \(SchoolCalendar.label(request.date))",
                              "\(request.kind.title), \(request.subject), status: \(request.status.title), \(SchoolCalendar.label(request.date))"))
    }
}

private struct RequestStatusBadge: View {
    let status: SchoolRequest.Status

    var body: some View {
        Text(status.title)
            .font(.caption.weight(.semibold))
            .foregroundStyle(color)
            .padding(.horizontal, 10)
            .padding(.vertical, 4)
            .background(color.opacity(0.15), in: .capsule)
    }

    private var color: Color {
        switch status {
        case .submitted: .blue
        case .reviewing: .orange
        case .done: .green
        }
    }
}

struct RequestForm: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(SchoolStore.self) private var store
    @State private var kind = SchoolRequest.Kind.leave
    @State private var subject = ""
    @State private var detail = ""
    @State private var date = Date.now
    @State private var showErrors = false
    @State private var confirmDiscard = false

    private var subjectText: String { subject.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var detailText: String { detail.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var changed: Bool {
        !subjectText.isEmpty || !detailText.isEmpty || kind != .leave
            || !SchoolCalendar.calendar.isDate(date, inSameDayAs: .now)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Picker(L("نوع درخواست", "Request Type"), selection: $kind) {
                        ForEach(SchoolRequest.Kind.allCases) { option in
                            Text(option.title).tag(option)
                        }
                    }
                    DatePicker(L("تاریخ", "Date"), selection: $date, displayedComponents: .date)
                }
                Section {
                    TextField(L("مثلاً مرخصی برای مراسم خانوادگی", "e.g. Leave for a family event"), text: $subject, axis: .vertical)
                    if showErrors && subjectText.isEmpty {
                        Text(L("موضوع را بنویسید.", "Enter a subject.")).font(.footnote).foregroundStyle(.red)
                    }
                } header: {
                    Text(L("موضوع", "Subject"))
                }
                Section {
                    TextEditor(text: $detail)
                        .frame(minHeight: 110)
                    if showErrors && detailText.isEmpty {
                        Text(L("توضیح درخواست را بنویسید.", "Enter the request details.")).font(.footnote).foregroundStyle(.red)
                    }
                } header: {
                    Text(L("توضیح", "Details"))
                } footer: {
                    Text(L("این درخواست فقط روی همین دستگاه ذخیره می‌شود.", "This request is saved only on this device."))
                }
            }
            .navigationTitle(L("درخواست تازه", "New Request"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(L("انصراف", "Cancel")) {
                        if changed { confirmDiscard = true } else { dismiss() }
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(L("ذخیره", "Save")) { save() }
                }
            }
            .interactiveDismissDisabled(changed)
            .confirmationDialog(L("تغییرات ذخیره نشده‌اند", "Unsaved Changes"), isPresented: $confirmDiscard, titleVisibility: .visible) {
                Button(L("صرف‌نظر از تغییرات", "Discard Changes"), role: .destructive) { dismiss() }
                Button(L("ادامهٔ ویرایش", "Continue Editing"), role: .cancel) {}
            } message: {
                Text(L("درخواستی که ننوشته‌اید از دست می‌رود.", "Your unsaved request will be lost."))
            }
        }
        .presentationDetents([.large])
    }

    private func save() {
        guard !subjectText.isEmpty, !detailText.isEmpty else {
            showErrors = true
            return
        }
        let day = SchoolCalendar.calendar.startOfDay(for: date)
        store.addRequest(SchoolRequest(kind: kind, subject: subjectText, detail: detailText, date: day))
        dismiss()
    }
}
