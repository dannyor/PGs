#include "structural_demo/durable.h"

#include <future>

namespace structural_demo {

StoredRecord ClassR::load(const std::string& id) {
  const auto position = records_.find(id);
  const auto value = position == records_.end() ? StoredRecord{} : position->second;
  trace_.record("ClassR", "load", id + ":" + std::to_string(value.revision));
  return value;
}

void ClassR::save(const std::string& id, StoredRecord next) {
  records_[id] = next;
  trace_.record("ClassR", "save", id + ":" + std::to_string(next.revision));
}

void ClassS::append(const std::string& id, int revision, int value) {
  entries_.push_back(id + ":" + std::to_string(revision) + ":" + std::to_string(value));
  trace_.record("ClassS", "append", std::to_string(entries_.size()));
}

void ClassT::notify(const std::string& account, int revision) {
  ++delivered_;
  trace_.record("ClassT", "notify", account + ":" + std::to_string(revision) + ":" + std::to_string(delivered_));
}

StoredRecord ClassQ::execute(const DemoRequest& request) {
  trace_.record("ClassQ", "execute", request.id);
  const auto current = repository_.load(request.id);
  const StoredRecord next{current.revision + 1, current.value + request.amount + static_cast<int>(request.tags.size())};
  auto save = std::async(std::launch::async, [&] { repository_.save(request.id, next); });
  auto journal = std::async(std::launch::async, [&] { journal_.append(request.id, next.revision, next.value); });
  auto notify = std::async(std::launch::async, [&] { notifications_.notify(request.account, next.revision); });
  save.get();
  journal.get();
  notify.get();
  trace_.record("ClassQ", "commit", std::to_string(next.revision) + ":" + std::to_string(next.value));
  return next;
}

}  // namespace structural_demo
