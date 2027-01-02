package nodegraph;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import org.junit.jupiter.api.Test;
import uniffi.nodegraph.HashStrategy;
import uniffi.nodegraph.InputValueDto;
import uniffi.nodegraph.IterationRun;
import uniffi.nodegraph.JsonException;
import uniffi.nodegraph.RunOutcome;
import uniffi.nodegraph.Step;
import uniffi.nodegraph_jvm.AlgorithmFacade;
import uniffi.nodegraph_jvm.HostLambda;

/** The same bindings from plain Java: every type and call a Java host needs must be reachable. */
class JavaCallerTest {
    private static final long MAX_LOOP_RUNS = 100;

    /**
     * The mock Wasm of the host block in sum_and_host_block.json, as that JSON carries it:
     * lib/tests/fixtures/double_the_sum.wat compiled, doubling the sum of every value it gets.
     */
    private static final String MOCK_WASM_BASE64 = "AGFzbQEAAAABEwNgBH9/f38Bf2ACf38Bf2ABfwADBAMAAQIFAwEAAQYHAX8BQcAACwc7BAZtZW1vcnkCAAxjYWJpX3JlYWxsb2MAAAljYWxjdWxhdGUAARNjYWJpX3Bvc3RfY2FsY3VsYXRlAAIKdQMdAQF/IwAgAkEBa2pBACACa3EhBCAEIANqJAAgBAtNAgF/AXwCQANAIAIgAU8NASADIAAgAkEYbGorAxCgIQMgAkEBaiECDAALC0EAQQA6AABBCEEAOgAAQRAgA0QAAAAAAAAAQKI5AwBBAAsHAEHAACQACwBtBG5hbWUCRgMABQADb2xkAQhvbGRfc2l6ZQIFYWxpZ24DBHNpemUEAmF0AQQABmlucHV0cwEFY291bnQCAWkDA3N1bQIBAAZyZXN1bHQDFQEBAgAEZG9uZQEKZWFjaF9pbnB1dAcHAQAEbmV4dA==";

    private static String resource(String name) throws IOException {
        try (InputStream json = Objects.requireNonNull(JavaCallerTest.class.getResourceAsStream("/" + name), name)) {
            return new String(json.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    @Test
    void givenTheJsonOfASumAndAHostBlock_whenRunWithAJavaLambda_thenTheLambdaGetsTheSum() throws Exception {
        // given
        String json = resource("sum_and_host_block.json");
        HostLambda doubleTheSum = inputs -> new InputValueDto.NumberValue(((InputValueDto.NumberValue) inputs.get("sum")).getV1() * 2);
        Map<String, InputValueDto> variables = Map.of("a", new InputValueDto.NumberValue(2), "b", new InputValueDto.NumberValue(3));

        // when
        RunOutcome outcome;
        try (AlgorithmFacade facade = new AlgorithmFacade(MAX_LOOP_RUNS)) {
            outcome = facade.runJson(json, variables, Map.of("double", doubleTheSum), Map.of(), HashStrategy.OFF, false);
        }

        // then
        RunOutcome.Completed completed = (RunOutcome.Completed) outcome;
        assertEquals(10.0, ((InputValueDto.NumberValue) completed.getValues().get("double")).getV1());
    }

    @Test
    void givenARepeatLoop_whenRunFromJava_thenItsRunNumbersAreLongs() throws Exception {
        // given
        String json = resource("counting_loop.json");

        // when
        RunOutcome outcome;
        try (AlgorithmFacade facade = new AlgorithmFacade(MAX_LOOP_RUNS)) {
            outcome = facade.runJson(json, Map.of(), Map.of(), Map.of(), HashStrategy.OFF, false);
        }

        // then
        Step.Repeat repeat = (Step.Repeat) ((RunOutcome.Completed) outcome).getSteps().getFirst();
        List<Long> numbers = repeat.getRuns().stream().map(IterationRun::getNumber).toList();
        assertEquals(List.of(1L, 2L, 3L), numbers);
    }

    @Test
    void givenTextThatIsntJson_whenValidatedFromJava_thenItThrowsACheckedJsonException() {
        // given
        String json = "not a definition";

        // when
        JsonException error;
        try (AlgorithmFacade facade = new AlgorithmFacade(MAX_LOOP_RUNS)) {
            error = assertThrows(JsonException.class, () -> facade.validateJson(json));
        }

        // then
        assertTrue(error.getMessage().startsWith("the definition isn't JSON of the library's format"), error.getMessage());
    }

    @Test
    void givenTheSha256OfTheMock_whenRunMockedWithCrash_thenItRuns() throws Exception {
        // given
        String json = resource("sum_and_host_block.json");
        byte[] hash = MessageDigest.getInstance("SHA-256").digest(Base64.getDecoder().decode(MOCK_WASM_BASE64));
        Map<String, InputValueDto> variables = Map.of("a", new InputValueDto.NumberValue(2), "b", new InputValueDto.NumberValue(3));

        // when
        RunOutcome outcome;
        try (AlgorithmFacade facade = new AlgorithmFacade(MAX_LOOP_RUNS)) {
            outcome = facade.runJson(json, variables, Map.of(), Map.of("double", hash), HashStrategy.CRASH, true);
        }

        // then: the mock gets the variables too, like a host lambda: (a + b + sum) × 2
        RunOutcome.Completed completed = (RunOutcome.Completed) outcome;
        assertEquals(20.0, ((InputValueDto.NumberValue) completed.getValues().get("double")).getV1());
    }
}
