# Structural outline demo — C++

C++17 translation of the twenty-class structural demo. It preserves the same four scenario contracts and ClassA–ClassT hierarchy while using native C++ state, exceptions, `std::future`, and `std::async`.

```bash
cmake -S . -B build
cmake --build build
ctest --test-dir build --output-on-failure
```

## Scenarios

- **Scenario1:** validation, parsing, rule evaluation, and local state mutation.
- **Scenario2:** nested authorization, enrichment, calculation, and auditing.
- **Scenario3:** three `std::async` branches followed by aggregation.
- **Scenario4:** repository load followed by parallel save, journal, and notification effects.
