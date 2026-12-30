package com.bookme;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

@SpringBootTest
@TestPropertySource(properties = {
		"app.jwt.secret=Ym9va21lLXRlc3Qtand0LXNlY3JldC1rZXktYXQtbGVhc3QtMzItYnl0ZXM=",
		"app.seed.enabled=false",
		"app.seed.books-enabled=false"
})
class BookMeApplicationTests {

	@Test
	void contextLoads() {
	}

}
