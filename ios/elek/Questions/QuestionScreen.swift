import SwiftUI

struct QuestionScreen: View {
    let questionId: String?
    @State private var question: Question?
    @State private var errorMessage: String?
    @State private var showAnswerScreen = false
    @State private var submittedQuestionId: String? = nil
    @State private var isQuestionScreenActive = false
    @State private var showMyQuestions = false

    var body: some View {
        NavigationView {
            VStack {
                if let question = question {
                    Text(question.category)
                    .font(.subheadline)
                    .foregroundColor(.gray)
                Text(question.label)
                    .font(.title2)
                    .fontDesign(.rounded)
                    .fontWeight(.black)
                    .padding()
                List(question.choices) { choice in
                    NavigationLink(destination: VotersScreen(question: question.label, choice: choice.label, choiceId: choice.id)) {
                        VStack(alignment: .leading) {
                            HStack {
                                Text(choice.label)
                                    .font(.headline)
                                    .fontDesign(.rounded)
                                    .fontWeight(.semibold)
                                Spacer()
                                if (choice.votes ?? 0) > 0 {
                                    Text(String(format: LocalizedStrings.Question.votes, choice.votes ?? 0))
                                    Text(String(format: "%.1f%%", (Double(choice.votes ?? 0) / Double(question.votes ?? 1)) * 100))
                                }
                            }
                            ProgressView(value: (Double(choice.votes ?? 0) / Double(question.votes ?? 1)))
                                .progressViewStyle(LinearProgressViewStyle())
                        }
                        .padding()
                        .background(question.choice == choice.id ? Color.green.opacity(0.3) : Color.clear)
                    }
                }
                HStack {
                    HStack {
                        Image(systemName: "chart.bar.fill")
                        Text("\(question.votes ?? 0)")
                        Image(systemName: "arrow.right.to.line")
                        Text("\(question.skips ?? 0)")
                    }
                    .padding()
                    .background(Color.gray.opacity(0.2))
                    .cornerRadius(10)
                    Spacer()
                    HStack {
                        Image(systemName: "hand.thumbsup.fill")
                            .foregroundColor(question.reaction == "like" ? .blue : .primary)
                            .onTapGesture {
                                print("Like button tapped")
                                ApiService.shared.createReaction(type: "question", parent: question.id, reaction: "like") { result in
                                    switch result {
                                    case .success(let response):
                                        if let response = response {
                                            self.question?.likes = response.likes
                                            self.question?.dislikes = response.dislikes
                                            self.question?.reaction = "like"
                                        }
                                    case .failure(let error):
                                        self.errorMessage = error.localizedDescription
                                    }
                                }
                            }
                        Text("\(question.likes ?? 0)")
                        Image(systemName: "hand.thumbsdown.fill")
                            .foregroundColor(question.reaction == "dislike" ? .blue : .primary)
                            .onTapGesture {
                                print("Dislike button tapped")
                                ApiService.shared.createReaction(type: "question", parent: question.id, reaction: "dislike") { result in
                                    switch result {
                                    case .success(let response):
                                        if let response = response {
                                            self.question?.likes = response.likes
                                            self.question?.dislikes = response.dislikes
                                            self.question?.reaction = "dislike"
                                        }
                                    case .failure(let error):
                                        self.errorMessage = error.localizedDescription
                                    }
                                }
                            }
                        Text("\(question.dislikes ?? 0)")
                    }
                    .padding()
                    .background(Color.gray.opacity(0.2))
                    .cornerRadius(10)

                    NavigationLink(destination: CommentsScreen(type: "question", parent: question.id)) {
                        HStack {
                            Image(systemName: "text.bubble.fill")
                            Text("\(question.comments ?? 0)")
                        }
                        .padding()
                        .background(Color.gray.opacity(0.2))
                        .cornerRadius(10)
                    }
                }
                Button(action: {
                    toggleFollow()
                }) {
                    Text(question.isFollowing ?? false ? LocalizedStrings.Profile.unfollow : LocalizedStrings.Profile.follow)
                        .padding()
                        .background(question.isFollowing ?? false ? Color.gray : Color.blue)
                        .foregroundColor(.white)
                        .cornerRadius(8)
                }
                .padding()
            } else if let errorMessage = errorMessage {
                Text(errorMessage)
                    .foregroundColor(.red)
            } else {
                ProgressView()
            }
            Spacer()
        }
        .onAppear(perform: loadQuestion)
        .onChange(of: questionId) {
            loadQuestion()
        }
        .navigationBarItems(trailing:
            Button(action: {
                self.showMyQuestions = true
            }) {
                Image(systemName: "clock")
            }
        )
        .sheet(isPresented: $showMyQuestions) {
            MyQuestionsScreen()
        }
        .onChange(of: showAnswerScreen) { _, newValue in
            if !newValue, submittedQuestionId != nil {
                isQuestionScreenActive = true
            }
        }
        .navigationDestination(isPresented: $isQuestionScreenActive) {
            QuestionScreen(questionId: submittedQuestionId ?? "")
        }
    }}

    private func loadQuestion() {
        if let questionId = questionId {
            ApiService.shared.getQuestion(id: questionId) { result in
                switch result {
                case .success(let question):
                    self.question = question
                case .failure(let error):
                    self.errorMessage = error.localizedDescription
                }
            }
        } else {
            ApiService.shared.getLastQuestion() { result in
                switch result {
                case .success(let question):
                    self.question = question
                case .failure(let error):
                    self.errorMessage = error.localizedDescription
                }
            }
        }
    }

    private func toggleFollow() {
        guard var question = question else { return }

        if question.isFollowing ?? false {
            ApiService.shared.unfollow(type: "question", parent: question.id) { result in
                switch result {
                case .success:
                    question.isFollowing = false
                    self.question = question
                case .failure(let error):
                    self.errorMessage = error.localizedDescription
                }
            }
        } else {
            ApiService.shared.follow(type: "question", parentId: question.id) { result in
                switch result {
                case .success:
                    question.isFollowing = true
                    self.question = question
                case .failure(let error):
                    self.errorMessage = error.localizedDescription
                }
            }
        }
    }
}
