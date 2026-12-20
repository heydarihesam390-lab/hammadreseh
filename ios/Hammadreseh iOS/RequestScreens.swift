import SwiftUI

struct RequestsScreen: View {
    @Environment(SchoolStore.self) private var store
    @State private var showForm = false

    var body: some View {
        SchoolPage {
            SectionHeading(title: "درخواست‌های من", action: "درخواست تازه") { showForm = true }
            if store.requests.isEmpty {
                EmptyCard(title: "هنوز درخواستی ثبت نکرده‌اید", icon: "tray",
                          detail: "مرخصی، گواهی یا هر درخواست دیگری را از «درخواست تازه» ثبت کنید و وضعیتش را همین‌جا ببینید.")
            } else {
                VStack(spacing: 8) {
                    ForEach(store.requests) { request in
                        RequestCard(request: request)
                    }
                }
            }
            Text("درخواست‌ها فقط روی همین دستگاه ذخیره می‌شوند و به مدرسه ارسال نمی‌شوند.")
                .font(.footnote).foregroundStyle(.secondary)
        }
        .navigationTitle("درخواست‌ها")
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { showForm = true } label: { Image(systemName: "plus") }
                    .accessibilityLabel("درخواست تازه")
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
        .accessibilityLabel("\(request.kind.title)، \(request.subject)، وضعیت \(request.status.title)، \(SchoolCalendar.label(request.date))")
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
                    Picker("نوع درخواست", selection: $kind) {
                        ForEach(SchoolRequest.Kind.allCases) { option in
                            Text(option.title).tag(option)
                        }
                    }
                    DatePicker("تاریخ", selection: $date, displayedComponents: .date)
                }
                Section {
                    TextField("مثلاً مرخصی برای مراسم خانوادگی", text: $subject, axis: .vertical)
                    if showErrors && subjectText.isEmpty {
                        Text("موضوع را بنویسید.").font(.footnote).foregroundStyle(.red)
                    }
                } header: {
                    Text("موضوع")
                }
                Section {
                    TextEditor(text: $detail)
                        .frame(minHeight: 110)
                    if showErrors && detailText.isEmpty {
                        Text("توضیح درخواست را بنویسید.").font(.footnote).foregroundStyle(.red)
                    }
                } header: {
                    Text("توضیح")
                } footer: {
                    Text("این درخواست فقط روی همین دستگاه ذخیره می‌شود.")
                }
            }
            .navigationTitle("درخواست تازه")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("انصراف") {
                        if changed { confirmDiscard = true } else { dismiss() }
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("ذخیره") { save() }
                }
            }
            .interactiveDismissDisabled(changed)
            .confirmationDialog("تغییرات ذخیره نشده‌اند", isPresented: $confirmDiscard, titleVisibility: .visible) {
                Button("صرف‌نظر از تغییرات", role: .destructive) { dismiss() }
                Button("ادامهٔ ویرایش", role: .cancel) {}
            } message: {
                Text("درخواستی که ننوشته‌اید از دست می‌رود.")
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
